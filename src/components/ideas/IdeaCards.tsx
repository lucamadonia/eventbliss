import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, Baby, Brain, Camera, ChevronRight, ClipboardList, Clock, Dices, Dumbbell, Flame, Gift,
  Heart, Lock, Map, MapPin, Mic, Music, Palette, PartyPopper, Puzzle, Search, Shirt, Smile, Target, Theater, Zap,
  Play, Sparkles, Trophy, Users, type LucideIcon,
} from "lucide-react";
import { type GameCategory, type GameItem } from "@/lib/games-library";
import { duration, spring } from "@/lib/motion";
import { coverFor, gameTime, isGame, type Idea } from "./discovery";

interface CardProps {
  idea: Idea;
  saved: boolean;
  onSave: () => void;
  onOpen: () => void;
}

const categoryIcons: Record<GameCategory, LucideIcon> = {
  jga_games: PartyPopper, family_games: Users, wedding_games: Heart, party_games: Dices,
  outdoor_games: MapPin, team_games: Trophy, icebreaker: Flame, kids_friendly: Baby,
};

const gameIcons: Record<string, LucideIcon> = {
  "📋": ClipboardList, "📝": ClipboardList, "🎭": Theater, "🔥": Flame, "📸": Camera,
  "📷": Camera, "🖼️": Camera, "🎤": Mic, "🎙️": Mic, "🗺️": Map, "🏆": Trophy, "💪": Dumbbell,
  "👕": Shirt, "👗": Shirt, "🎵": Music, "🎲": Dices, "💑": Heart, "🎯": Target,
  "🎨": Palette, "🔐": Lock, "🧠": Brain, "🌙": Sparkles, "🎁": Gift, "🔍": Search,
  "🧩": Puzzle, "😊": Smile, "⚡": Zap,
};

export function GameFacts({ game }: { game: GameItem }) {
  const { t, i18n } = useTranslation();
  const { min, max } = game.groupSize;
  const number = new Intl.NumberFormat(i18n.language);
  return (
    <span className="idea-facts">
      <span><Users /><bdi dir="ltr">{number.format(min)}–{max ? number.format(max) : "∞"}</bdi></span>
      <span><Clock /><bdi dir="ltr">{gameTime(game.duration, i18n.language, t)}</bdi></span>
    </span>
  );
}

function SaveIdea({ idea, saved, onSave }: Pick<CardProps, "idea" | "saved" | "onSave">) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const action = t(saved ? "native.ideas.discovery.remove" : "gamesLibrary.favoriteToggle");
  return (
    <button type="button" className="idea-save" onClick={onSave} aria-pressed={saved}
      aria-label={action + " · " + t(idea.nameKey)} title={action}>
      <motion.span key={String(saved)} initial={reduced || !saved ? false : { scale: .75 }}
        animate={{ scale: 1 }} transition={spring.snappy}>
        <Heart fill={saved ? "currentColor" : "none"} />
      </motion.span>
    </button>
  );
}

export function FeaturedIdea({ onNext, ...props }: CardProps & { onNext?: () => void }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const { idea, onOpen } = props;
  const game = isGame(idea);
  const title = t(idea.nameKey);
  const action = t(game ? "gamesLibrary.showInstructions" : "gamesLibrary.showDetails");
  return (
    <section className="idea-feature">
      <motion.img key={idea.id} src={coverFor(idea)} alt="" className="idea-backdrop"
        initial={reduced ? false : { opacity: .7 }} animate={{ opacity: 1 }}
        transition={{ duration: duration.instant }} onError={e => { e.currentTarget.hidden = true; }} />
      <span className="idea-pick"><Sparkles />{t("native.ideas.discovery.pick")}</span>
      <div className="idea-feature-copy" aria-live="polite" aria-atomic>
        <h2>{title}</h2>
        {game ? <GameFacts game={idea} /> : <p>{t(idea.descriptionKey)}</p>}
      </div>
      <div className="idea-feature-buttons">
        <button type="button" className="idea-open" onClick={onOpen} aria-haspopup="dialog"
          aria-label={action + " · " + title}>{action}<ArrowRight className="rtl:rotate-180" /></button>
        {onNext && (
          <button type="button" className="idea-next" onClick={onNext} title={t("native.ideas.discovery.next")}
            aria-label={t("native.ideas.discovery.next")}><Dices /></button>
        )}
        <SaveIdea {...props} />
      </div>
    </section>
  );
}

export function IdeaCoverCard(props: CardProps) {
  const { t } = useTranslation();
  const { idea, onOpen } = props;
  return (
    <article className="idea-tile">
      <button type="button" onClick={onOpen} aria-haspopup="dialog" className="idea-tile-open">
        <span className="idea-tile-art">
          <img loading="lazy" src={coverFor(idea)} alt="" className={isGame(idea) ? "object-right" : "object-center"}
            onError={e => { e.currentTarget.hidden = true; }} />
        </span>
        <span className="idea-tile-info">
          {!isGame(idea) && <span className="idea-colors" aria-hidden>
            {Object.values(idea.colorPalette).map((hex, i) => <span key={i} style={{ backgroundColor: hex }} />)}
          </span>}
          <span className="idea-name">{t(idea.nameKey)}</span>
          {isGame(idea) ? <GameFacts game={idea} /> : <span className="idea-desc">{t(idea.descriptionKey)}</span>}
        </span>
      </button>
      <SaveIdea {...props} />
    </article>
  );
}

export function GameRow({ game, onPlay, ...props }: Omit<CardProps, "idea"> & { game: GameItem; onPlay?: () => void }) {
  const { t } = useTranslation();
  const Icon = gameIcons[game.emoji] ?? categoryIcons[game.categories[0]] ?? Dices;
  return (
    <article className="idea-row">
      <button type="button" onClick={props.onOpen} aria-haspopup="dialog" className="idea-row-open">
        <span className="idea-symbol"><Icon /></span>
        <span className="min-w-0 flex-1">
          <span className="idea-name">{t(game.nameKey)}</span>
          <span className="idea-desc">{t(game.descriptionKey)}</span>
          <GameFacts game={game} />
        </span>
        <ChevronRight className="self-center text-muted-foreground rtl:rotate-180" />
      </button>
      <SaveIdea idea={game} {...props} />
      {onPlay && (
        <button className="idea-play" type="button" onClick={onPlay}
          aria-label={t("native.ideas.playableCta") + " · " + t(game.nameKey)}>
          <Play className="size-4 fill-current" />{t("native.ideas.playableCta")}
        </button>
      )}
    </article>
  );
}
