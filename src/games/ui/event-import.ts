import { PLAYER_NAME_MAX } from '../party/session-schema';

export type Participant = { id: string; name: string };
export type EventSeat = { name: string };

/** Party seats are identified by their normalized name. Keep the first occurrence. */
export function importChoices(rows: Participant[], taken: readonly EventSeat[], nameLimit = PLAYER_NAME_MAX) {
  const clean = (name: string) => name.trim().replace(/\s+/g, ' ');
  const seen = new Set(taken.map(p => clean(p.name).toLowerCase()));
  return rows.flatMap(p => {
    const name = clean(p.name || '');
    if (!name) return [];
    const key = name.toLowerCase();
    const reason = [...name].length > nameLimit ? 'long' : seen.has(key) ? 'duplicate' : null;
    seen.add(key);
    return [{ ...p, name, reason }];
  });
}

export function selectedGuests(rows: ReturnType<typeof importChoices>, selection: ReadonlySet<string> | null, remaining: number) {
  return rows.filter(p => !p.reason && (!selection || selection.has(p.id))).slice(0, Math.max(0, remaining));
}
