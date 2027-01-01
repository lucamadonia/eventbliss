/** Taktzeiten in Millisekunden — volle und vereinfachte Fassung. */
const DRAW_BEATS = {
  flip: 380,
  /** Wie lange die aufgedeckte Karte stehen bleibt. */
  hold: 420,
  /** Der Bust haelt laenger — der Schreck braucht Zeit. */
  holdBust: 900,
  out: 220,
  reducedTotal: 420,
} as const;

export function drawRevealDuration(isBust: boolean, reduced: boolean): number {
  if (reduced) return DRAW_BEATS.reducedTotal;
  return DRAW_BEATS.flip + (isBust ? DRAW_BEATS.holdBust : DRAW_BEATS.hold) + DRAW_BEATS.out;
}

export { DRAW_BEATS };
