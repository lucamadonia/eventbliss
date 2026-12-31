import type { ParticipantBalance } from "./types";

export type BalanceRow = Pick<ParticipantBalance, "participant_id" | "net_balance">;

/** Missing or ambiguous participant data must never look like a zero balance. */
export function personalBalance(rows: BalanceRow[] | undefined, id: string | undefined) {
  if (!id || !rows) return null;
  const mine = rows.filter(row => row.participant_id === id);
  const amount = mine[0]?.net_balance;
  if (mine.length !== 1 || !Number.isFinite(amount)) return null;
  return Math.abs(amount) < 0.005 ? 0 : amount;
}

/** Never infer the group state from a subset of balances or from no rows. */
export function groupSettled(rows: BalanceRow[] | undefined, participants: { id: string }[]) {
  if (!rows?.length || rows.length !== participants.length) return false;
  const known = new Set(rows.filter(row => Number.isFinite(row.net_balance) &&
    Math.abs(row.net_balance) < 0.005).map(row => row.participant_id));
  return known.size === participants.length && participants.every(p => known.has(p.id));
}
