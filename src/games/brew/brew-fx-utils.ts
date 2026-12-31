/** Zutatenfarben brauchen für Schatten und Verläufe einen Alphakanal. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Die Kartenplatte einer Zutat — dunkler Grund, in der Zutatenfarbe getoent.
 *
 * WARUM ZENTRAL: Vier Stellen zeichnen dieselbe Karte — Tablett und Theke auf
 * dem Telefon, beide Zonen auf dem Fernseher. Frueher hatte nur der Fernseher
 * eine Toenung (`cardPlate` dort), das Telefon zeigte ein neutrales
 * `bg-white/[0.06]`. Damit fehlte auf dem Telefon die Bruecke zwischen der
 * Karte und der Fluessigkeitsschicht, zu der sie im Glas wird.
 *
 * Dunkle Platte statt Vollfarbe, weil vier Zutatenfarben nahezu weiss sind
 * (#F3E7D3, #E8EEF5, #DCEFF7, #E3D18A) — auf ihnen verschwaende jedes dunkel
 * gedachte Artwork.
 */
export function ingredientPlate(
  color: string,
  /** Ohne Angabe der Grundton des Zaubertrank-Gewands wie bisher. */
  plateBase = "#120E1C",
  /** Wie stark die Karte nach aussen leuchtet. */
  glow: "none" | "soft" | "strong" = "soft",
): { background: string; boxShadow: string } {
  return {
    background: [
      // Deckenlicht von oben — ohne das liest die Karte als flaches Rechteck.
      "radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,0.14), transparent 55%)",
      `linear-gradient(168deg, ${withAlpha(color, 0.42)}, ${withAlpha(color, 0.12)} 62%, ${withAlpha(color, 0.20)})`,
      plateBase,
    ].join(", "),
    boxShadow: [
      "inset 0 1px 0 rgba(255,255,255,0.14)",
      `inset 0 0 0 1px ${withAlpha(color, glow === "strong" ? 0.95 : 0.5)}`,
      "0 8px 18px -10px rgba(0,0,0,0.85)",
      glow === "none" ? "" : `0 0 ${glow === "strong" ? 34 : 22}px ${glow === "strong" ? -6 : -12}px ${withAlpha(color, 0.95)}`,
    ].filter(Boolean).join(", "),
  };
}

/**
 * Die Taktzeiten des Eingiessens, in Millisekunden.
 *
 * EINE Tabelle fuer alles — nach dem Vorbild von `splashBeats` in motion.ts.
 * `BrewGame` stellt danach seinen Timer, `Glass` seine Schichtverzoegerung und
 * `PourFlight` seine Fluege. Zwei getrennte Zahlen waeren zwei Wahrheiten, und
 * die eine liefe der anderen davon.
 */
export const POUR_BEATS = {
  /** Passende heben sich, Ballast sinkt — die Sortierung wird sichtbar. */
  sort: 140,
  /** Standbild. HIER liegt die Erklaerung: man liest ab, was wohin geht. */
  hold: 160,
  /** Ab hier fliegt die erste passende Karte. */
  depart: 300,
  /** Versatz zwischen zwei passenden Karten. */
  stagger: 70,
  /** Ab fuenf passenden Karten enger takten, sonst wird der Guss zaeh. */
  staggerTight: 45,
  tightFrom: 5,
  /** Reisezeit einer passenden Karte zum Glashals. */
  flight: 420,
  /** Dauer der Verfluessigung beim Aufprall. */
  melt: 260,
  /** Der Ballast startet spaeter — erst die Belohnung, dann die Folge. */
  leftoverGap: 90,
  leftoverStagger: 60,
  leftoverFlight: 380,
  /** Nachklang, bevor der Zug wechselt. */
  settle: 220,
  /** Bei Bewegungsarmut ersetzt eine lange Lesepause die ganze Reise. */
  reducedHold: 700,
} as const;

/**
 * Wie lange ein Guss insgesamt dauert.
 *
 * Einzige Quelle fuer den Zugwechsel-Timer und die Schichtverzoegerung im Glas.
 * Der Zugwechsel MUSS warten: das grosse Glas gehoert der aktiven Person —
 * wechselt der Zug sofort, wechselt mitten im Flug das Ziel, und die Karten
 * flogen sichtbar ins Glas der naechsten Person.
 */
export function pourDuration(used: number, leftover: number, reduce = false): number {
  if (reduce) return POUR_BEATS.reducedHold;
  const stag = used >= POUR_BEATS.tightFrom ? POUR_BEATS.staggerTight : POUR_BEATS.stagger;
  const upDone = used > 0
    ? POUR_BEATS.depart + (used - 1) * stag + POUR_BEATS.flight + POUR_BEATS.melt
    : POUR_BEATS.depart;
  const downDone = leftover > 0
    ? POUR_BEATS.depart + POUR_BEATS.leftoverGap
      + (leftover - 1) * POUR_BEATS.leftoverStagger + POUR_BEATS.leftoverFlight
    : 0;
  return Math.max(upDone, downDone) + POUR_BEATS.settle;
}

/** Wann die i-te passende Karte im Glas ankommt — relativ zum Guss-Beginn. */
export function arrivalAt(i: number, used: number): number {
  const stag = used >= POUR_BEATS.tightFrom ? POUR_BEATS.staggerTight : POUR_BEATS.stagger;
  return POUR_BEATS.depart + i * stag + POUR_BEATS.flight;
}
