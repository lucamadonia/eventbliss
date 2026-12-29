export function speedFuseMs(minSeconds: number, maxSeconds: number, reductionMs: number) {
  const min = Math.max(5000, minSeconds * 1000 - reductionMs);
  return { min, max: Math.max(min, 8000, maxSeconds * 1000 - reductionMs) };
}

/** Answer keys belong to the host until play has ended. */
export function publicBombState<T extends { phase: string; currentQuiz: { correctIndex: number } | null }>(state: T): T {
  return state.phase === 'playing' && state.currentQuiz
    ? { ...state, currentQuiz: { ...state.currentQuiz, correctIndex: -1 } }
    : state;
}

/** Shared ranks for ties: 1, 1, 3 — plain numbers, no leading zeros. */
export function bombRanks(penalties: readonly number[]): number[] {
  return penalties.map(p => penalties.filter(other => other < p).length + 1);
}

/** A hidden fuse still shortens in Speed. Other modes ignore past speed rounds. */
export function speedFuseRange(state: { randomTimer: boolean; mode: string; timerMin: number; timerMax: number }, reductionMs: number) {
  const min = state.randomTimer ? 15 : state.timerMin;
  const max = state.randomTimer ? 90 : state.timerMax;
  return state.mode === 'speed' ? speedFuseMs(min, max, reductionMs) : { min: min * 1000, max: max * 1000 };
}
