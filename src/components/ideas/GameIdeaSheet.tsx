import { lazy, Suspense, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Copy, Play, Share2, Timer, Trophy, Volume2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GameItem } from "@/lib/games-library";
import { localizeMaterial } from "@/lib/game-materials-i18n";
import { useHaptics } from "@/hooks/useHaptics";
import { GameAudioPlayer } from "./GameAudioPlayer";
import { IdeaSheet } from "./IdeaSheet";
import { useIdeaSharing } from "./useIdeaSharing";
import { GameFacts } from "./IdeaCards";
import { coverFor } from "./discovery";

const GameTimer = lazy(() => import("./GameTimer").then(module => ({ default: module.GameTimer })));

interface GameIdeaSheetProps {
  web: boolean;
  game: GameItem;
  onClose: () => void;
  onPlay?: () => void;
}

export function GameIdeaSheet({ web, game, onClose, onPlay }: GameIdeaSheetProps) {
  const { t, i18n } = useTranslation();
  const [audio, setAudio] = useState(false);
  const haptics = useHaptics();
  const [timer, setTimer] = useState(false);
  const { copy, share, sharing, feedback } = useIdeaSharing();
  const text = t(game.instructionsKey);
  const art = coverFor(game);

  return (
    <IdeaSheet onClose={onClose} action={onPlay ? (
      <button type="button" className="idea-action" onClick={onPlay}>
        <Play className="size-5 fill-current" />{t("native.ideas.playableCta")}
      </button>
    ) : (
      <button type="button" className="idea-action" disabled={sharing}
        onClick={() => share(t(game.nameKey), text)}>
        <Share2 className="size-5 shrink-0" />{t("common.share")}
      </button>
    )} status={
      <div role="status" className="pointer-events-none absolute inset-x-4 top-[4.5rem] flex justify-center">
        {feedback && <span className="rounded-2xl bg-foreground px-4 py-3 font-semibold text-background">
          {t(feedback.error ? "eventStudio.copyError" : "common.copied")}
        </span>}
      </div>
    }>
      {art && <img className="max-h-[28dvh] w-full object-cover object-[70%_36%]" alt="" src={art} />}
      <div className="space-y-5 px-5 pt-5 sm:px-8" style={{
        paddingBottom: "calc(2rem + max(env(safe-area-inset-bottom),var(--safe-area-inset-bottom,0px)))",
      }}>
        <div>
          <Dialog.Title className="font-display text-3xl font-semibold leading-tight tracking-tight">{t(game.nameKey)}</Dialog.Title>
          <Dialog.Description className="mt-2 leading-relaxed text-muted-foreground">{t(game.descriptionKey)}</Dialog.Description>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <GameFacts game={game} />
            <span className="inline-flex items-center gap-1"><Trophy className="size-4" />{t(`native.ideas.difficulty.${game.difficulty}`)}</span>
          </div>
        </div>
        {!!game.materials?.length && (
          <section>
            <h3 className="mb-2 font-semibold">{t("native.ideas.material")}</h3>
            <ul className="flex flex-wrap gap-2">
              {game.materials.map(m => (
                <li key={m} className="rounded-2xl bg-secondary px-3 py-2 text-sm">{localizeMaterial(m, i18n.language)}</li>
              ))}
            </ul>
          </section>
        )}
        <section className="space-y-2 border-t border-border pt-4 leading-relaxed">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold">{t("gamesLibrary.showInstructions")}</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="idea-tool"
              aria-expanded={audio} onClick={() => { haptics.light(); setAudio(!audio); }}>
              <Volume2 />{t("native.ideas.readAloud")}
            </button>
            {web && <button type="button" className="idea-tool" aria-expanded={timer} onClick={() => setTimer(!timer)}>
              <Timer />{t("gamesLibrary.timer.title")}
            </button>}
            <button type="button" className="idea-tool" onClick={() => copy(text)}>
              <Copy />{t("common.copy")}
            </button>
            {onPlay && <button type="button" className="idea-tool" disabled={sharing}
              onClick={() => share(t(game.nameKey), text)}><Share2 />{t("common.share")}</button>}
          </div>
          {timer && <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
            <GameTimer compact onClose={() => setTimer(false)} />
          </Suspense>}
          {audio && <GameAudioPlayer text={text} language={i18n.language} compact />}
          {text.split("\n").filter(Boolean).map((line, index) => {
            const heading = /^\*\*(.+?)\*\*\s*(.*)/.exec(line);
            if (heading) return <div key={index} className="pt-2">
              <h4 className="font-semibold">{heading[1]}</h4>{heading[2] && <p>{heading[2]}</p>}
            </div>;
            const point = /^([-•]|\d+[.)])\s*(.*)/.exec(line);
            return point
              ? <p className="flex gap-2" key={index}><bdi className="font-semibold text-primary">{point[1]}</bdi>{point[2]}</p>
              : <p key={index}>{line}</p>;
          })}
        </section>
      </div>
    </IdeaSheet>
  );
}
