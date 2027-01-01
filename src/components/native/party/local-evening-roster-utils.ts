/** The single move that turns `before` into `after` (a drag step), or null. */
export function diffMove(before: readonly string[], after: readonly string[]): [number, number] | null {
  const first = before.findIndex((id, i) => id !== after[i]);
  if (first < 0 || before.length !== after.length) return null;
  // Moved down: the item at `first` reappears later; moved up: a later item now sits at `first`.
  const movedDown = after[first] === before[first + 1];
  const id = movedDown ? before[first] : after[first];
  return [before.indexOf(id), after.indexOf(id)];
}
