/**
 * Nur echte Emoji sind Spieler-Symbole. Manche Bruecken schicken als Rueckfall
 * den Anfangsbuchstaben — dann lieber das Emoji aus der Teilnehmerliste.
 */
export function emojiOnly(avatar: unknown): string | undefined {
  return typeof avatar === 'string' && /\p{Extended_Pictographic}/u.test(avatar) ? avatar : undefined;
}

/** Hex-Farbe oder Rueckfall (Glow/Verlaeufe rechnen mit #rrggbb). */
export function hexOr(color: unknown, fallback: string): string {
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

/** Alpha-Suffix fuer #rrggbb. */
export const alpha = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
