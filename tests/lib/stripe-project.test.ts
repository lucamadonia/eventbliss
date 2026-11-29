import { describe, expect, it } from "vitest";
import {
  PROJECT_METADATA,
  declaredProject,
  isForeignProject,
  isOwnInvoice,
  isOwnProject,
  isOwnSubscription,
  findOwnSubscription,
  lineItemsUseOwnPrice,
  ownCustomerCandidates,
  ownPriceIds,
  pickOwnCustomer,
} from "../../supabase/functions/_shared/stripe-project";

const OWN = new Set(["price_eventMonthly", "price_eventLifetime"]);
const sub = (metadata: Record<string, string>, price: string) => ({ metadata, items: { data: [{ price: { id: price } }] } });

describe("stripe-project: who owns an object in the shared Stripe account", () => {
  it("reads both spellings siblings use and ignores empty values", () => {
    expect(PROJECT_METADATA).toEqual({ project: "EVENT" });
    expect(declaredProject({ project: "WEALTH" })).toBe("WEALTH");
    expect(declaredProject({ project: "bookingbliss" })).toBe("BOOKINGBLISS");
    expect(declaredProject({ project_code: "TRACK" })).toBe("TRACK");
    expect(declaredProject({ project: " " })).toBeNull();
    expect(declaredProject(null)).toBeNull();
    expect(isOwnProject({ project: "event" })).toBe(true);
    expect(isForeignProject({ project_code: "CONTACT" })).toBe(true);
    expect(isForeignProject({})).toBe(false);
  });

  it("collects only configured price ids", () => {
    const env: Record<string, string> = { STRIPE_PRICE_MONTHLY: " price_eventMonthly ", STRIPE_PRICE_YEARLY: "" };
    expect([...ownPriceIds((name) => env[name])]).toEqual(["price_eventMonthly"]);
  });

  it("a subscription of a sibling app never counts, whatever its price or user_id", () => {
    expect(isOwnSubscription(sub({ project: "WEALTH", user_id: "u1" }, "price_wealthPlus"), OWN)).toBe(false);
    expect(isOwnSubscription(sub({ project_code: "TRACK" }, "price_eventMonthly"), OWN)).toBe(false);
    // Untagged with a foreign price: metadata without any project key.
    expect(isOwnSubscription(sub({ tenant_id: "t1" }, "price_trackPro"), OWN)).toBe(false);
  });

  it("own subscriptions count: tagged, or legacy untagged with one of our prices", () => {
    expect(isOwnSubscription(sub({ project: "EVENT" }, "price_newUnknown"), OWN)).toBe(true);
    expect(isOwnSubscription(sub({}, "price_eventMonthly"), OWN)).toBe(true);
    expect(isOwnSubscription({ metadata: {}, items: { data: [] } }, OWN)).toBe(false);
  });

  it("a lifetime checkout without a tag needs our lifetime price", () => {
    expect(lineItemsUseOwnPrice({ data: [{ price: { id: "price_eventLifetime" } }] }, OWN)).toBe(true);
    expect(lineItemsUseOwnPrice({ data: [{ price: { id: "price_credits50" } }] }, OWN)).toBe(false);
    expect(lineItemsUseOwnPrice(null, OWN)).toBe(false);
  });

  it("never picks the customer of a sibling app that merely shares the e-mail address", () => {
    const wealth = { id: "cus_wealth", metadata: { project: "WEALTH" } };
    const untagged = { id: "cus_old", metadata: {} };
    const event = { id: "cus_event", metadata: { project: "EVENT" } };
    expect(pickOwnCustomer([wealth, untagged])).toBeNull();
    expect(pickOwnCustomer([wealth, untagged, event])).toBe(event);
    expect(pickOwnCustomer([{ ...event, deleted: true }])).toBeNull();
  });

  it("shows only EventBliss invoices", () => {
    const line = (price: string) => ({ pricing: { price_details: { price } } });
    expect(isOwnInvoice({ parent: { subscription_details: { metadata: { project: "EVENT" } } } }, OWN)).toBe(true);
    expect(
      isOwnInvoice(
        { parent: { subscription_details: { metadata: { project: "WEALTH" } } }, lines: { data: [line("price_eventMonthly")] } },
        OWN,
      ),
    ).toBe(false);
    expect(isOwnInvoice({ lines: { data: [line("price_eventMonthly")] } }, OWN)).toBe(true);
    expect(isOwnInvoice({ lines: { data: [{ price: { id: "price_trackPro" } }] } }, OWN)).toBe(false);
  });
  it("orders candidate customers: stored id, tagged, untagged; never a sibling app", () => {
    const customers = [
      { id: "cus_track", metadata: { project_code: "TRACK" } },
      { id: "cus_old", metadata: {} },
      { id: "cus_event", metadata: { project: "EVENT" } },
      { id: "cus_gone", deleted: true, metadata: { project: "EVENT" } },
    ];
    expect(ownCustomerCandidates("cus_db", customers)).toEqual(["cus_db", "cus_event", "cus_old"]);
    expect(ownCustomerCandidates("cus_event", customers)).toEqual(["cus_event", "cus_old"]);
    expect(ownCustomerCandidates(null, [customers[0]])).toEqual([]);
  });

  it("a WealthBliss subscription under the same e-mail does not make an EventBliss user premium", async () => {
    const byCustomer: Record<string, ReturnType<typeof sub>[]> = {
      cus_old: [sub({ project: "WEALTH" }, "price_wealthPlus")],
      cus_event: [sub({ project: "WEALTH" }, "price_wealthPlus"), sub({ project: "EVENT" }, "price_eventMonthly")],
    };
    const listActive = async (id: string) => byCustomer[id] ?? [];
    expect(await findOwnSubscription(["cus_old"], listActive, OWN)).toBeNull();
    const found = await findOwnSubscription(["cus_old", "cus_event"], listActive, OWN);
    expect(found?.customerId).toBe("cus_event");
    expect(found?.subscription.metadata).toEqual({ project: "EVENT" });
  });

  it("skips a stored customer id from the old Stripe account, but not real failures", async () => {
    const missing = Object.assign(new Error("No such customer"), { code: "resource_missing" });
    const listActive = async (id: string) => {
      if (id === "cus_oldAccount") throw missing;
      if (id === "cus_down") throw new Error("network");
      return [sub({ project: "EVENT" }, "price_eventMonthly")];
    };
    expect((await findOwnSubscription(["cus_oldAccount", "cus_event"], listActive, OWN))?.customerId).toBe("cus_event");
    expect(await findOwnSubscription(["cus_oldAccount"], listActive, OWN)).toBeNull();
    await expect(findOwnSubscription(["cus_down", "cus_event"], listActive, OWN)).rejects.toThrow("network");
  });
});
