// Project separation inside the shared Stripe account.
//
// EventBliss shares ONE Stripe account with sibling apps (Trackbliss,
// WealthBliss, BookingBliss, ContactBliss). Every event of that account reaches
// our webhook, and one person can be a customer of several apps under the same
// e-mail address. Without a filter, a purchase in a sibling app could unlock
// EventBliss Premium, and "cancel my subscription" could cancel theirs.
//
// Rule: an object is ours if it carries `project=EVENT`. Objects created before
// the tag existed (or by the dashboard) are accepted only on hard evidence: one
// of OUR price ids. Everything else is foreign and is ignored.
//
// Deliberately import-free (no Deno, no esm.sh) so it runs in the Edge Runtime
// and under vitest, like stripe-compat.ts.

export const STRIPE_PROJECT = "EVENT";

/** Spread into every `metadata` we send to Stripe. */
export const PROJECT_METADATA = { project: STRIPE_PROJECT } as const;

/** Env vars that hold EventBliss price ids (consumer plans + agency tiers). */
export const OWN_PRICE_ENV_VARS = [
  "STRIPE_PRICE_MONTHLY",
  "STRIPE_PRICE_YEARLY",
  "STRIPE_PRICE_LIFETIME",
  "STRIPE_PRICE_AGENCY_PROFESSIONAL",
  "STRIPE_PRICE_AGENCY_ENTERPRISE",
] as const;

type Metadata = Record<string, string | null | undefined> | null | undefined;

/**
 * Project an object declares, upper-cased. Siblings use either `project`
 * (WEALTH, bookingbliss) or `project_code` (TRACK, CONTACT).
 */
export function declaredProject(metadata: Metadata): string | null {
  const raw = metadata?.project ?? metadata?.project_code;
  return typeof raw === "string" && raw.trim() !== "" ? raw.trim().toUpperCase() : null;
}

export function isOwnProject(metadata: Metadata): boolean {
  return declaredProject(metadata) === STRIPE_PROJECT;
}

/** Tagged for another app. Untagged objects are NOT foreign by this test alone. */
export function isForeignProject(metadata: Metadata): boolean {
  const project = declaredProject(metadata);
  return project !== null && project !== STRIPE_PROJECT;
}

/** Configured EventBliss price ids; empty or unset env vars are skipped. */
export function ownPriceIds(getEnv: (name: string) => string | undefined): Set<string> {
  const ids = new Set<string>();
  for (const name of OWN_PRICE_ENV_VARS) {
    const value = getEnv(name)?.trim();
    if (value) ids.add(value);
  }
  return ids;
}

export interface PricedItemsLike {
  metadata?: Metadata;
  items?: { data?: Array<{ price?: { id?: string | null } | null } | null> | null } | null;
}

/**
 * Is this subscription an EventBliss subscription?
 * Tagged EVENT: yes. Tagged for a sibling: no. Untagged (legacy): only if it
 * bills one of our prices.
 */
export function isOwnSubscription(subscription: PricedItemsLike, ownPrices: ReadonlySet<string>): boolean {
  if (isOwnProject(subscription.metadata)) return true;
  if (isForeignProject(subscription.metadata)) return false;
  return (subscription.items?.data ?? []).some((item) => {
    const id = item?.price?.id;
    return typeof id === "string" && ownPrices.has(id);
  });
}

export interface LineItemsLike {
  data?: Array<{ price?: { id?: string | null } | null } | null> | null;
}

/** One-time checkout (lifetime): an untagged session counts only with our price. */
export function lineItemsUseOwnPrice(lineItems: LineItemsLike | null | undefined, ownPrices: ReadonlySet<string>): boolean {
  return (lineItems?.data ?? []).some((item) => {
    const id = item?.price?.id;
    return typeof id === "string" && ownPrices.has(id);
  });
}

export interface CustomerLike {
  id: string;
  deleted?: boolean;
  metadata?: Metadata;
}

/**
 * The EventBliss customer among the customers sharing one e-mail address.
 * Never falls back to "the first one": that may be the customer of a sibling
 * app, whose subscriptions, invoices and portal are none of our business.
 */
export function pickOwnCustomer<T extends CustomerLike>(customers: readonly T[]): T | null {
  return customers.find((c) => !c.deleted && isOwnProject(c.metadata)) ?? null;
}

export interface InvoiceProjectLike {
  metadata?: Metadata;
  parent?: { subscription_details?: { metadata?: Metadata } | null } | null;
  lines?: {
    data?: Array<{
      pricing?: { price_details?: { price?: string | { id?: string | null } | null } | null } | null;
      price?: { id?: string | null } | null;
    } | null> | null;
  } | null;
}

/** Invoice belongs to EventBliss: tag on the invoice or its subscription, else one of our prices. */
export function isOwnInvoice(invoice: InvoiceProjectLike, ownPrices: ReadonlySet<string>): boolean {
  const subscriptionMetadata = invoice.parent?.subscription_details?.metadata;
  if (isOwnProject(invoice.metadata) || isOwnProject(subscriptionMetadata)) return true;
  if (isForeignProject(invoice.metadata) || isForeignProject(subscriptionMetadata)) return false;
  return (invoice.lines?.data ?? []).some((line) => {
    const basil = line?.pricing?.price_details?.price;
    const id = typeof basil === "string" ? basil : basil?.id ?? line?.price?.id;
    return typeof id === "string" && ownPrices.has(id);
  });
}

/**
 * Stripe customers that may hold an EventBliss subscription for one user, best
 * first: the id our own database stored, then customers tagged EVENT, then
 * untagged legacy customers. Customers tagged for a sibling app are never
 * candidates. Untagged ones are safe to look at only because every later step
 * still demands an own subscription or invoice.
 */
export function ownCustomerCandidates(
  storedCustomerId: string | null | undefined,
  customers: readonly CustomerLike[],
  limit = 5,
): string[] {
  const alive = customers.filter((c) => !c.deleted && !isForeignProject(c.metadata));
  const ordered = [
    ...(storedCustomerId ? [storedCustomerId] : []),
    ...alive.filter((c) => isOwnProject(c.metadata)).map((c) => c.id),
    ...alive.filter((c) => !isOwnProject(c.metadata)).map((c) => c.id),
  ];
  return [...new Set(ordered)].slice(0, limit);
}

/** Stripe answers `resource_missing` for an id that does not exist in this account. */
export function isMissingResource(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "resource_missing";
}

/**
 * First active EventBliss subscription among the candidate customers.
 * `listActive` is injected so this stays import-free and testable.
 *
 * A stored customer id can be stale: ids saved before the move to the shared
 * account belong to the old Stripe account and do not exist here. Such a
 * candidate is skipped; every other error still surfaces.
 */
export async function findOwnSubscription<S extends PricedItemsLike>(
  candidateCustomerIds: readonly string[],
  listActive: (customerId: string) => Promise<readonly S[]>,
  ownPrices: ReadonlySet<string>,
): Promise<{ customerId: string; subscription: S } | null> {
  for (const customerId of candidateCustomerIds) {
    let active: readonly S[];
    try {
      active = await listActive(customerId);
    } catch (error) {
      if (isMissingResource(error)) continue;
      throw error;
    }
    const subscription = active.find((s) => isOwnSubscription(s, ownPrices));
    if (subscription) return { customerId, subscription };
  }
  return null;
}
