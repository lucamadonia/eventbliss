import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { gamesLibrary } from "@/lib/games-library";
import { themeIdeas } from "@/lib/theme-ideas-library";
import { catalog, coverFor, defaultFilters, gameTime, ideaKey, matchesIdea, passesFilters, readFavorites, splitIdeas } from "@/components/ideas/discovery";

it("features a real available idea exactly once, including after switching the suggestion", () => {
  for (const [source, ordered] of [[gamesLibrary, catalog.games], [themeIdeas, catalog.themes]] as const) {
    expect(ordered.map(ideaKey).sort()).toEqual(source.map(ideaKey).sort());
    const { feature, canChange, remaining } = splitIdeas(ordered, true, 0);
    expect(feature && remaining.includes(feature)).toBe(false);
    expect(remaining).toHaveLength(source.length - 1);
    expect(canChange).toBe(true);
    expect(splitIdeas(ordered, true, 1).feature).not.toBe(feature);
    expect(splitIdeas(ordered, false, 1).remaining).toBe(ordered);
    for (const item of ordered) {
      const file = coverFor(item);
      if (file) expect(existsSync("public" + file), file).toBe(true);
    }
  }
  expect(catalog.games.filter(coverFor)).toHaveLength(3);
  expect(catalog.games.some(item => item.isAlcoholRelated)).toBe(false);
});

it("keeps local saves distinct, ignores stale data and tolerates broken storage", () => {
  const keys = [ideaKey(catalog.games[0]), ideaKey(catalog.themes[0])];
  expect(readFavorites(JSON.stringify([...keys, ...keys, 42, "game:gone"]))).toEqual(new Set(keys));
  for (const raw of ["{", "null", "{}", null]) expect(readFavorites(raw).size).toBe(0);
});

it("searches translated names, descriptions and tags inside the selected category", () => {
  const game = catalog.games[0];
  const translate = (key: string) => key === game.nameKey ? "İstanbul" : "Karaoke mit Freunden";
  expect(matchesIdea(game, "all", " istanbul  ", "tr", translate)).toBe(true);
  expect(matchesIdea(game, game.categories[0], "FREUNDEN", "de", translate)).toBe(true);
  expect(matchesIdea(game, "outdoor_games", "karaoke", "de", translate)).toBe(false);
  const theme = catalog.themes[0];
  expect(matchesIdea(theme, theme.category, theme.tags[0], "en", () => "")).toBe(true);
  expect(splitIdeas([], true, 0)).toEqual({ feature: undefined, canChange: false, remaining: [] });
});

it("localizes time ranges and named durations", () => {
  expect(gameTime("60-120min", "en", String)).toMatch(/60–120.*min/);
  expect(gameTime("während der Feier", "en", String)).toBe("native.ideas.discovery.partyTime");
});

it("combines event filters with game constraints without applying difficulty to themes", () => {
  const filters = { ...defaultFilters, event: "family", level: "easy", kids: true };
  const options = catalog.games.filter(game => passesFilters(game, filters));
  expect(options.length).toBeGreaterThan(0);
  expect(options.every(game => game.eventTypes.includes("family") && game.isKidsFriendly && game.difficulty === "easy")).toBe(true);
  expect(catalog.themes.filter(theme => passesFilters(theme, filters)))
    .toEqual(catalog.themes.filter(theme => theme.eventTypes.includes("family")));
});
