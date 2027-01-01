import type { CSSProperties } from 'react';
import { CATEGORY_ACCENT, type CategoryPlayer } from './category-rules';

/**
 * Design §9 building blocks for Kategorie: one look on phone and TV.
 * Ground #060810 → panel #0d0915 (hairline + top light edge) → active #16101f
 * with glow. Player colour is light (glow/ring/gradient), never text colour.
 */
export const colorOf = (player?: Pick<CategoryPlayer, 'color'> | null) => player?.color || CATEGORY_ACCENT;

/** Stage background; the active player's colour as an 18 % radial light when it is your turn. */
export function stageBackground(color: string, lit: boolean): CSSProperties {
  return {
    background: lit ? `radial-gradient(120% 70% at 50% 18%, ${color}2e 0%, transparent 62%), #060810` : '#060810',
    transition: 'background 700ms ease',
    '--stage-bg': '#060810',
  } as CSSProperties;
}
