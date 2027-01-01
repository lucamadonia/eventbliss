import { readFileSync } from "node:fs";
import { parse } from "postcss";
import { describe, expect, it } from "vitest";
import { designClasses } from "@/lib/app-designs";

const css = parse(readFileSync("src/index.css", "utf8"));
type Color = number[];

// These tokens are space-separated HSL triples or aliases. Fail on a new
// format rather than silently testing a fallback colour.
function palette(design: string) {
  const values = new Map<string, string>();
  css.walkRules(rule => {
    if (!rule.selectors.some(s => s === ":root" || s === "." + design)) return;
    rule.walkDecls(/^--/, ({ prop, value }) => { values.set(prop, value); });
  });
  function color(role: string, seen = new Set<string>()): Color {
    if (seen.has(role)) throw new Error("Circular colour alias " + role);
    const value = values.get("--" + role) ?? "";
    const alias = value.match(/^var\(--([\w-]+)\)$/);
    if (alias) return color(alias[1], seen.add(role));
    const match = value.match(/^(\d+) (\d+)% (\d+)%$/);
    if (!match) throw new Error(`Invalid ${design} / ${role} / ${value}`);
    const h = Number(match[1]) / 30;
    const s = Number(match[2]) / 100;
    const l = Number(match[3]) / 100;
    const a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => {
      const k = (n + h) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) / 255;
    });
  }
  return (role: string) => color(role);
}

function luminance(color: Color) {
  const [r, g, b] = color.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Color, b: Color) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function mix(a: Color, b: Color, opacity: number) {
  return a.map((v, i) => v * opacity + b[i] * (1 - opacity));
}

describe.each(designClasses)("%s design", design => {
  const color = palette(design);
  const actions = ["primary", "accent", "success", "warning", "destructive"];
  it("keeps the inverse controls legible on dark photos and in party sheets", () => {
    expect(contrast(color("on-light"), color("on-dark"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color("on-dark"), [0.12, 0.11, 0.18])).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps labels readable on solid controls, cards and menus", () => {
    for (const role of [...actions, "card", "popover", "muted", "secondary", "sidebar-primary", "sidebar-accent"]) {
      expect(contrast(color(role), color(role + "-foreground")), role).toBeGreaterThanOrEqual(4.5);
    }
    for (const action of ["primary", "destructive"]) {
      const hover = mix(color(action), color("card"), 0.9);
      expect(contrast(hover, color(action + "-foreground")), action + " hover").toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps text and selection tints readable on the canvas and cards", () => {
    for (const surface of ["background", "card", "muted", "secondary"]) {
      for (const role of ["foreground", "muted-foreground", ...actions]) {
        expect(contrast(color(role), color(surface)), role + " on " + surface).toBeGreaterThanOrEqual(4.5);
      }
      for (const role of ["ring", "input"]) {
        expect(contrast(color(role), color(surface)), role + " on " + surface).toBeGreaterThanOrEqual(3);
      }
    }
    for (const role of actions) {
      const tint = mix(color(role), color("background"), 0.15);
      expect(contrast(color(role), tint), role + " on tint").toBeGreaterThanOrEqual(4.5);
    }
  });

  it("maintains legible gradient labels across both ramps", () => {
    for (const stop of ["primary-end", "accent"]) {
      for (let i = 0; i <= 20; i++) {
        const fill = mix(color("primary"), color(stop), i / 20);
        expect(contrast(fill, color("primary-foreground")), stop).toBeGreaterThanOrEqual(4.5);
        expect(contrast(fill, color("background")), stop + " as text").toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
