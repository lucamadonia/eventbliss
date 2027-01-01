/** Personal next-themes preferences. These are independent of the public
 * design an organiser chooses for an event invitation. */
export const appDesigns = [
  { id: "midnight", label: "evening.midnight", dark: true },
  { id: "champagne", label: "evening.champagne", dark: false },
  { id: "sunset", label: "evening.sunset", dark: false },
  { id: "electric", label: "evening.electric", dark: true },
  { id: "minimal", label: "evening.minimal", dark: false },
  { id: "rose", label: "native.profile.themeRose", dark: false },
  { id: "light", label: "native.profile.themeLight", dark: false },
  { id: "dark", label: "native.profile.themeDark", dark: true },
  { id: "system", label: "theme.system", dark: undefined },
] as const;

export type AppDesign = (typeof appDesigns)[number];
export type DesignId = AppDesign["id"];

// next-themes appends "system" when enableSystem is true.
export const designClasses = appDesigns.filter(d => d.id !== "system").map(d => d.id);

export function currentDesign(id?: string): AppDesign {
  return appDesigns.find(design => design.id === id) ?? appDesigns[appDesigns.length - 1];
}
