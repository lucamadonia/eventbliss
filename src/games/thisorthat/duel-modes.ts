export const duelModes = {
  classic: { seconds: 0, rounds: 15 },
  speed: { seconds: 5, rounds: 15 },
  debatte: { seconds: 0, rounds: 15 },
  chaos: { seconds: 3, rounds: 25 },
} as const;

export type DuelMode = keyof typeof duelModes;
export const timedDuel = (mode: string) => mode === 'speed' || mode === 'chaos';
export const discussionSeconds = 30;

export function duelResult(votes: Record<string, 'A' | 'B'>) {
  const values = Object.values(votes);
  const aCount = values.filter(v => v === 'A').length;
  const total = values.length;
  const aPct = total ? Math.round(aCount * 100 / total) : 0;
  return { total, aCount, bCount: total - aCount, aPct, bPct: total ? 100 - aPct : 0 };
}
