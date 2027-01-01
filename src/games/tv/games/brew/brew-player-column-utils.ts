import { INGREDIENTS, type IngredientId } from '@/games/brew/brew-content';

export function toStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** Typ-Wache: nur Kennungen, die `INGREDIENTS` wirklich kennt, duerfen weiter —
 * sonst wirft ein Zugriff auf `undefined` und reisst die ganze Ansicht mit. */
export function isKnownIngredient(id: string): id is IngredientId {
  return Object.prototype.hasOwnProperty.call(INGREDIENTS, id);
}
