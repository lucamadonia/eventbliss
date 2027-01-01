import { type WPPlayer } from './wp-tv';

interface Ranked { p: WPPlayer; i: number; rank: number }

export function rankWordPress(players: WPPlayer[]): Ranked[] {
  const sorted = players.map((p, i) => ({ p, i })).sort((a, b) => (b.p.score ?? 0) - (a.p.score ?? 0));
  return sorted.map((e) => ({ ...e, rank: 1 + sorted.findIndex((x) => (x.p.score ?? 0) === (e.p.score ?? 0)) }));
}

export { type Ranked };
