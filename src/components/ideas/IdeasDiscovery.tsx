import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatch, useNavigate } from "react-router-dom";
import { Gamepad2, Heart, Palette, Search, Shuffle, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { type GameItem } from "@/lib/games-library";
import { themeCategories } from "@/lib/theme-ideas-library";
import { ideaToPlayable } from "@/lib/playable-games";
import { useBackGuard } from "@/lib/back-guard";
import { useOptionalAuthContext } from "@/components/auth/auth-context";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import { useHaptics } from "@/hooks/useHaptics";
import { ThemeDetailSheet } from "./ThemeDetailSheet";
import { GameIdeaSheet } from "./GameIdeaSheet";
import { PlayableGamesShelf } from "./PlayableGamesShelf";
import { FeaturedIdea, GameRow, IdeaCoverCard } from "./IdeaCards";
import {
  catalog, defaultFilters, passesFilters, coverFor, ideaKey, isGame, matchesIdea, readFavorites, splitIdeas, type Idea, type IdeaTab,
} from "./discovery";
import { IdeaFilters } from "./IdeaFilters";
import "./discovery.css";

const categories = {
  games: [
    ["party_games", "party"], ["jga_games", "jga"], ["outdoor_games", "outdoor"],
    ["team_games", "team"], ["icebreaker", "icebreaker"], ["family_games", "familie"],
    ["wedding_games", "hochzeit"], ["kids_friendly", "kids"],
  ].map(([id, label]) => ({ id, labelKey: id === "kids_friendly" ? "gamesLibrary.categories.kids_friendly" : "native.ideas.categories." + label })),
  themes: themeCategories,
};
const all = { id: "all", labelKey: "native.ideas.categories.alle" };
const batch = 20;

export function IdeasDiscovery({ web = false }: { web?: boolean }) {
  const account = useOptionalAuthContext()?.user?.id;
  const storageKey = "eventbliss:ideas:v1:" + (account ?? "guest");
  return <Discovery key={storageKey} storageKey={storageKey} web={web} />;
}

function Discovery({ storageKey, web }: { storageKey: string; web: boolean }) {
  // Native tab screens stay mounted when another route becomes active.
  const active = Boolean(useMatch("/ideas"));
  const { t, i18n } = useTranslation();
  const haptics = useHaptics();
  const navigate = useNavigate();
  const hidden = useHiddenGames();
  const [tab, setTab] = useState<IdeaTab>("games");
  const [category, setCategory] = useState({ games: "all", themes: "all" });
  const [detail, setDetail] = useState<Idea | null>(null);
  const [saved, setSaved] = useState(() => {
    try { return readFavorites(localStorage.getItem(storageKey)); }
    catch { return new Set<string>(); }
  });
  const [savedOnly, setSavedOnly] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [search, setSearch] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [filters, setFilters] = useState(defaultFilters);
  const filtered = filters.event !== "all" || (tab === "games" && (
    filters.level !== "all" || filters.kids || filters.classic || filters.alcoholFree
  ));
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(batch);
  const [index, setIndex] = useState({ games: 0, themes: 0 });
  const searchButton = useRef<HTMLButtonElement>(null);

  const railRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const rail = railRef.current;
    const button = rail?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!active || !rail || !button) return;
    const bounds = button.getBoundingClientRect();
    const parent = rail.getBoundingClientRect();
    if (bounds.left < parent.left || bounds.right > parent.right) {
      rail.scrollLeft += bounds.left - parent.left + (bounds.width - parent.width) / 2;
    }
  }, [tab, category, active]);

  function closeSearch() {
    setSearch(false);
    setQuery("");
    setLimit(batch);
    searchButton.current?.focus({ preventScroll: true });
  }
  useBackGuard(() => {
    if (advanced) setAdvanced(false);
    else if (search) closeSearch();
    else setSavedOnly(false);
    return true;
  }, active && !detail && (search || savedOnly || advanced));

  function toggle(idea: Idea) {
    const next = new Set(saved);
    const id = ideaKey(idea);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      setSaved(next);
      setSaveError(false);
      haptics.light();
    } catch { setSaveError(true); }
  }

  const results = useMemo(() => {
    const match = (idea: Idea) => (!savedOnly || saved.has(ideaKey(idea))) &&
      passesFilters(idea, filters) && matchesIdea(idea, category[isGame(idea) ? "games" : "themes"], query, i18n.language, t);
    return { games: catalog.games.filter(match), themes: catalog.themes.filter(match) };
  }, [category, query, i18n.language, t, savedOnly, saved, filters]);

  const discover = !search && !filtered && !savedOnly && category[tab] === "all";
  const { feature, canChange, remaining } = splitIdeas(results[tab], discover, index[tab]);
  const visible = remaining.slice(0, limit);
  const cards = visible.filter(coverFor);
  const rows = visible.filter((item): item is GameItem => isGame(item) && !coverFor(item));
  const placeholder = t(tab === "games" ? "native.ideas.searchGames" : "native.ideas.searchThemes");
  const savedLabel = t("native.ideas.discovery.saved");

  function playAction(game: GameItem) {
    const id = ideaToPlayable[game.id];
    if (!id || hidden.has(id)) return;
    return () => { haptics.medium(); setDetail(null); navigate("/games/" + id); };
  }

  function cardProps(idea: Idea) {
    return {
      idea, saved: saved.has(ideaKey(idea)), onSave: () => toggle(idea),
      onOpen: () => { haptics.light(); setDetail(idea); },
    };
  }

  function clearFilters() {
    setCategory({ games: "all", themes: "all" });
    setFilters(defaultFilters);
    setAdvanced(false);
    setQuery("");
    setLimit(batch);
  }

  function showSaved() {
    haptics.select();
    clearFilters();
    setSearch(false);
    setSavedOnly(!savedOnly);
    if (!savedOnly && saved.size && !catalog[tab].some(i => saved.has(ideaKey(i)))) {
      setTab(tab === "games" ? "themes" : "games");
    }
  }

  return (
    <main className={"ideas-discovery bg-background text-foreground " +
      (web ? "min-h-screen pt-24" : "native-scroll safe-top pb-tabbar h-full")}>
      <div className="idea-content">
        <header className="idea-header">
          <h1>{savedOnly ? savedLabel : t("nativeTabs.ideas")}{!savedOnly && <Sparkles aria-hidden />}</h1>
          <div className="flex flex-wrap gap-2">
            {web && <Link className="idea-action" to="/games">{t("ideasHub.openGames")}</Link>}
            <button type="button" ref={searchButton} aria-label={t("common.search")} aria-expanded={search}
              onClick={() => { if (search) closeSearch(); else setSearch(true); }}>
              {search ? <X /> : <Search />}
            </button>
            <button type="button" aria-expanded={advanced} aria-label={t("common.filter")}
              onClick={() => setAdvanced(!advanced)}>
              <SlidersHorizontal />{filtered && <span>✓</span>}
            </button>
            <button type="button" aria-label={savedLabel + " (" + saved.size + ")"} aria-pressed={savedOnly}
              onClick={showSaved}>
              <Heart fill={savedOnly ? "currentColor" : "none"} />
              {!!saved.size && <span>{saved.size.toLocaleString(i18n.language)}</span>}
            </button>
          </div>
        </header>

        {search && (
          <div className="idea-search">
            <Search />
            <input autoFocus type="search" value={query} placeholder={placeholder} aria-label={placeholder}
              onChange={event => { setQuery(event.target.value); setLimit(batch); }}
              onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); closeSearch(); } }} />
          </div>
        )}
        <div className="idea-tabs">
          {(["games", "themes"] as const).map(key => (
            <button type="button" key={key} aria-pressed={tab === key}
              onClick={() => { if (tab !== key) { haptics.select(); setTab(key); setLimit(batch); } }}>
              {key === "games" ? <Gamepad2 /> : <Palette />}
              <span>{t(`ideasHub.tabs.${key}`)}</span>
              <span className="idea-count">{results[key].length.toLocaleString(i18n.language)}</span>
            </button>
          ))}
        </div>

        {advanced && <IdeaFilters tab={tab} filters={filters} clear={clearFilters}
          onChange={next => { setFilters(next); setLimit(batch); }} />}
        <div ref={railRef} className="idea-filters no-scrollbar" key={tab + String(savedOnly)} role="group" aria-label={t("common.filter")}>
          {[all, ...categories[tab]].map(({ id, labelKey }) => (
            <button type="button" key={id} aria-pressed={category[tab] === id}
              onClick={() => {
                haptics.select();
                setCategory({ ...category, [tab]: id });
                setLimit(batch);
              }}>{t(labelKey)}</button>
          ))}
          {(web || advanced) && !!results[tab].length && (
            <button type="button" className="idea-random"
              onClick={() => {
                const options = results[tab];
                haptics.light();
                setDetail(options[Math.floor(Math.random() * options.length)]);
              }}>
              <Shuffle />{t(tab === "games" ? "gamesLibrary.random" : "gamesLibrary.randomTheme")}
            </button>
          )}
        </div>
        {saveError && <p role="alert" className="mb-4 text-destructive">{t("native.ideas.discovery.saveError")}</p>}
        {feature && <FeaturedIdea {...cardProps(feature)} onNext={canChange ? () => {
          haptics.select();
          setIndex(prev => ({ ...prev, [tab]: prev[tab] + 1 }));
        } : undefined} />}
        {!!cards.length && (
          <div className="idea-covers">
            {cards.map(idea => <IdeaCoverCard key={ideaKey(idea)} {...cardProps(idea)} />)}
          </div>
        )}
        {discover && tab === "games" && <PlayableGamesShelf />}
        {!!rows.length && (
          <div className="idea-rows">
            {rows.map(game => <GameRow key={game.id} game={game} {...cardProps(game)} onPlay={playAction(game)} />)}
          </div>
        )}
        {remaining.length > limit && (
          <button type="button" className="idea-action mx-auto" onClick={() => { haptics.light(); setLimit(limit + batch); }}>
            {t("native.ideas.loadMore")} (+{Math.min(batch, remaining.length - limit)})
          </button>
        )}
        {!results[tab].length && (
          <div className="idea-empty">
            {savedOnly ? <Heart /> : <Search />}
            <p role="status">{savedOnly && !saved.size ? t("native.ideas.discovery.emptySaved")
              : t(tab === "games" ? "native.ideas.noGames" : "native.ideas.noThemes")}</p>
            <button type="button" className="idea-action" onClick={() => {
              clearFilters(); setSearch(false);
              if (savedOnly && !catalog[tab].some(i => saved.has(ideaKey(i)))) setSavedOnly(false);
            }}>{t("common.reset")}</button>
          </div>
        )}
      </div>
      {web && (
        <footer className="mx-auto flex max-w-xl flex-col items-center gap-4 px-5 pb-12 text-center">
          <h2 className="font-display text-2xl font-semibold">{t("ideasHub.cta.title")}</h2>
          <p className="text-muted-foreground">{t("ideasHub.cta.description")}</p>
          <Link className="idea-action" to="/create">{t("ideasHub.cta.button")}</Link>
        </footer>
      )}
      {active && detail && (isGame(detail)
        ? <GameIdeaSheet web={web} game={detail} onClose={() => setDetail(null)} onPlay={playAction(detail)} />
        : <ThemeDetailSheet theme={detail} onClose={() => setDetail(null)} />)}
    </main>
  );
}
