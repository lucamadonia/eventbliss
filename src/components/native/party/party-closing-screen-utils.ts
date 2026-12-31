/** Podium order on screen: 2nd · 1st · 3rd (the winner in the middle, highest). */
export function podiumOrder<T>(top: readonly T[]): T[] {
  return [top[1], top[0], top[2]].filter((x): x is T => x !== undefined);
}
