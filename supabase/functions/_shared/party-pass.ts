export const PARTY_PASS_ID = 'eventbliss_party_pass_24h';

export function subscriptionPlan(product: unknown) {
  if (typeof product !== 'string') return null;
  const match = /^eventbliss_premium_(monthly|yearly)(?::[a-z0-9-]+)?$/.exec(product);
  return match?.[1] ?? (product === 'eventbliss_premium_lifetime' ? 'lifetime' : null);
}

// Called only after verification of the RevenueCat webhook authorization.
// A test transaction can grant access only to a specifically configured tester.
export function passReceipt(event: Record<string, unknown>, sandboxAccounts = '', now = Date.now()) {
  const { type, product_id, transaction_id, app_user_id, environment, store, purchased_at_ms } = event;
  if (product_id !== PARTY_PASS_ID || (store !== 'APP_STORE' && store !== 'PLAY_STORE')
    || typeof transaction_id !== 'string' || !transaction_id.trim() || transaction_id.length > 255) return null;
  const revoke = type === 'CANCELLATION' || type === 'EXPIRATION';
  if (environment !== 'PRODUCTION' && environment !== 'SANDBOX') return null;
  if (!revoke) {
    if (type !== 'NON_RENEWING_PURCHASE' || typeof app_user_id !== 'string' ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(app_user_id)) return null;
    if (environment === 'SANDBOX' && !sandboxAccounts.split(',').map(s => s.trim()).includes(app_user_id)) return null;
    if (typeof purchased_at_ms !== 'number' || !Number.isSafeInteger(purchased_at_ms) ||
      purchased_at_ms <= 0 || purchased_at_ms > now + 120000) return null;
  }
  return {
    p_store: store, p_environment: environment, p_transaction: transaction_id,
    p_account: revoke ? null : String(app_user_id),
    p_purchased_at: revoke ? null : new Date(Number(purchased_at_ms)).toISOString(),
    p_revoke: revoke,
  };
}
