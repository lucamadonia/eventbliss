/** Host-only, ephemeral. Never persisted in a party snapshot or sent to other seats. */
let pending: { room: string; game: string } | undefined;

export function planReplay(room?: string, game?: string) {
  pending = room && game ? { room, game } : undefined;
}

export function takeReplay(room: string, game: string) {
  if (pending?.room !== room || pending.game !== game) return false;
  pending = undefined;
  return true;
}
