import { type BombPlayer } from './bomb-tv';

export interface RankedBombPlayer { p: BombPlayer; i: number; rank: number }

/** Wenigste Strafen vorne; Gleichstand teilt sich den Platz. */
export function rankBombPlayers(players: BombPlayer[]): RankedBombPlayer[] {
  const sorted = players.map((p, i) => ({ p, i })).sort((a, b) => (a.p.penalties ?? 0) - (b.p.penalties ?? 0));
  return sorted.map((e) => ({ ...e, rank: 1 + sorted.findIndex((x) => (x.p.penalties ?? 0) === (e.p.penalties ?? 0)) }));
}
