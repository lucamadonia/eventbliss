import { describe, expect, it } from "vitest";
import { appDesigns, currentDesign, designClasses } from "@/lib/app-designs";
import { readFileSync } from "node:fs";

describe("personal app designs", () => {
  it("keeps all saved theme names and lets next-themes resolve system exactly once", () => {
    expect(new Set(designClasses)).toEqual(new Set([
      "light", "dark", "rose", "midnight", "champagne", "sunset", "electric", "minimal",
    ]));
    expect(new Set(appDesigns.map(d => d.id)).size).toBe(appDesigns.length);
    expect(currentDesign("unknown").id).toBe("system");
    expect(currentDesign().id).toBe("system");
  });

  it("uses the correct icon contrast for each explicit palette", () => {
    expect(designClasses.filter(id => currentDesign(id).dark).sort()).toEqual(["dark", "electric", "midnight"]);
    expect(currentDesign("system").dark).toBeUndefined();
  });

  it.each(["de", "en", "ar", "es", "fr", "it", "nl", "pl", "pt", "tr"])("has translated design and screen controls for %s", lang => {
    const locale = JSON.parse(readFileSync(`src/i18n/locales/${lang}.json`, "utf8"));
    expect(locale.native.games.unlockPremiumSub).toContain("{{total}}");
    for (const key of ["common.menu", "auth.showPassword", "gamesLibrary.favoriteToggle", "appDesign.choose", "appDesign.title", "appDesign.hint", "appDesign.apply", ...appDesigns.map(d => d.label)]) {
      const text = key.split(".").reduce((o, name) => o?.[name], locale);
      expect(text, key).toEqual(expect.stringMatching(/\S/));
    }
  });
});
