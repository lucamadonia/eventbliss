import { gamesLibrary, type GameItem } from "@/lib/games-library";
import { themeIdeas, type ThemeItem } from "@/lib/theme-ideas-library";

export type Idea = GameItem | ThemeItem;
export type IdeaTab = "games" | "themes";

export function isGame(idea: Idea): idea is GameItem {
  return "instructionsKey" in idea;
}

export const ideaKey = (idea: Idea) => (isGame(idea) ? "game:" : "theme:") + idea.id;

const gameArt: Record<string, string> = {
  karaoke_battle: "karaoke",
  photo_scavenger_hunt: "photo",
  campfire_stories: "campfire",
};

export function coverFor(idea: Idea) {
  if (!isGame(idea)) return "/images/themes/" + idea.id + ".webp";
  if (gameArt[idea.id]) return "/images/ideas/" + gameArt[idea.id] + ".webp";
}

// Only promote items present in the public, already moderated catalog.
function ordered<T extends Idea>(source: T[], order: string[]) {
  const preferred = order.flatMap(id => source.filter(item => item.id === id));
  return [...preferred, ...source.filter(item => !order.includes(item.id))];
}

export const catalog = {
  games: ordered(gamesLibrary, Object.keys(gameArt)),
  themes: ordered(themeIdeas, ["garden_party", "80s_retro", "italian_dolce_vita", "under_the_stars", "bohemian_sunset", "neon_glow"]),
};
const known = new Set([...catalog.games, ...catalog.themes].map(ideaKey));

export function readFavorites(raw: string | null): Set<string> {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(data)) return new Set(data.filter(key => typeof key === "string" && known.has(key)));
  } catch {
    // Older or corrupted local data must not prevent opening Ideas.
  }
  return new Set();
}

export function matchesIdea(
  idea: Idea, category: string, search: string, language: string, translate: (key: string) => string,
) {
  if (category !== "all" && !(isGame(idea)
    ? idea.categories.some(c => c === category)
    : idea.category === category)) return false;
  const query = search.trim().toLocaleLowerCase(language);
  return !query || [translate(idea.nameKey), translate(idea.descriptionKey), ...idea.tags]
    .some(term => term.toLocaleLowerCase(language).includes(query));
}

export function splitIdeas(ideas: Idea[], displayFeature: boolean, selection: number) {
  const options = displayFeature ? ideas.filter(coverFor) : [];
  const feature = options.length ? options[selection % options.length] : undefined;
  return { feature, canChange: options.length > 1, remaining: feature ? ideas.filter(i => i !== feature) : ideas };
}

const durationKeys: Record<string, string> = {
  "ganzen Abend": "evening",
  "während der Feier": "partyTime",
  "während Zeremonie": "ceremony",
};

export function gameTime(duration: string, lang: string, translate: (key: string) => string) {
  if (durationKeys[duration]) return translate("native.ideas.discovery." + durationKeys[duration]);
  const match = /^(\d+)(?:-(\d+))?min(\+?)$/.exec(duration);
  if (!match) return duration;
  const [, from, to, suffix] = match;
  const range = new Intl.NumberFormat(lang);
  const minutes = new Intl.NumberFormat(lang, { style: "unit", unit: "minute", unitDisplay: "short" });
  return (to ? range.format(+from) + "–" : "") + minutes.format(+(to ?? from)) + suffix;
}

export const defaultFilters = { event: "all", level: "all", classic: false, kids: false, alcoholFree: false };
export type Filters = typeof defaultFilters;

export function passesFilters(idea: Idea, filters: Filters) {
  if (filters.event !== "all" && !idea.eventTypes.some(event => event === filters.event)) return false;
  return !isGame(idea) || (
    (!filters.kids || idea.isKidsFriendly) && (!filters.classic || idea.isClassic === true) &&
    (!filters.alcoholFree || !idea.isAlcoholRelated) && (filters.level === "all" || idea.difficulty === filters.level)
  );
}
