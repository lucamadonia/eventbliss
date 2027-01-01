import { type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  Check, Copy, Gamepad2, Lightbulb, Music, Palette, PartyPopper,
  Play, Share2, Shirt, type LucideIcon,
} from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import { useIdeaSharing } from "./useIdeaSharing";
import { IdeaSheet } from "./IdeaSheet";
import { GameFacts } from "./IdeaCards";
import { gamesLibrary } from "@/lib/games-library";
import { ideaToPlayable } from "@/lib/playable-games";
import type { ThemeCategory, ThemeItem } from "@/lib/theme-ideas-library";

const CATEGORY_LABEL_KEY: Record<ThemeCategory, string> = {
  retro: "native.ideas.themeCategories.retro",
  elegant: "native.ideas.themeCategories.elegant",
  casual: "native.ideas.themeCategories.casual",
  adventure: "native.ideas.themeCategories.abenteuer",
  cultural: "native.ideas.themeCategories.kultur",
  seasonal: "native.ideas.themeCategories.saison",
  costume: "native.ideas.themeCategories.kostuem",
  relaxation: "native.ideas.themeCategories.wellness",
};

function SectionLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold leading-tight tracking-tight">
      <Icon aria-hidden strokeWidth={1.75} className="size-5 shrink-0 text-primary" />
      {children}
    </h3>
  );
}

interface ThemeDetailSheetProps {
  theme: ThemeItem | null;
  onClose: () => void;
}

export function ThemeDetailSheet({ theme, onClose }: ThemeDetailSheetProps) {
  return theme && <ThemeDetail key={theme.id} theme={theme} onClose={onClose} />;
}

function ThemeDetail({ theme, onClose }: { theme: ThemeItem; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const hiddenGames = useHiddenGames();
  const { copy, share, sharing, feedback } = useIdeaSharing();

  const colors = [theme.colorPalette.primary, theme.colorPalette.secondary, theme.colorPalette.accent];
  const activities = theme.suggestedActivities
    .map(id => gamesLibrary.find(game => game.id === id))
    .filter(game => game !== undefined);

  return (
    <IdeaSheet
      onClose={onClose}
      action={
        <button
          type="button"
          disabled={sharing}
          onClick={() => share(t(theme.nameKey), t("native.ideas.themeDetail.shareText", {
            name: t(theme.nameKey), description: t(theme.descriptionKey),
          }))}
          className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground active:opacity-90 disabled:opacity-60"
        >
          <Share2 aria-hidden className="size-5 shrink-0" />
          {t("native.ideas.themeDetail.share")}
        </button>
      }
      status={
        <div role="status" className="pointer-events-none absolute inset-x-4 top-[4.5rem] flex justify-center">
          {feedback && (
            <span className="rounded-2xl bg-foreground px-4 py-3 text-center text-sm font-semibold text-background">
              {feedback.error ? t("eventStudio.copyError") : t("native.ideas.themeDetail.copied")}
            </span>
          )}
        </div>
      }
    >
      {/* Decorative colors belong to the party. Text and controls follow the app design. */}
      <div className="bg-card sm:grid sm:grid-cols-[40%_1fr]">
        <div className="relative h-[clamp(9rem,25dvh,15rem)] overflow-hidden sm:h-auto sm:min-h-64">
          <div aria-hidden className="absolute inset-0 flex">
            {colors.map((hex, index) => <span key={index} className="flex-1" style={{ backgroundColor: hex }} />)}
          </div>
          <img
            src={`/images/themes/${theme.id}.webp`}
            alt=""
            onError={e => { e.currentTarget.hidden = true; }}
            className="absolute inset-0 size-full object-cover"
          />
        </div>
        <div className="min-w-0 self-center px-5 py-5 sm:p-8">
          <p className="text-sm font-semibold text-primary">{t(CATEGORY_LABEL_KEY[theme.category])}</p>
          <Dialog.Title className="mt-1 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {t(theme.nameKey)}
          </Dialog.Title>
          <Dialog.Description className="mt-2 leading-relaxed text-muted-foreground">
            {t(theme.descriptionKey)}
          </Dialog.Description>
          {theme.eventTypes.length > 0 && (
            <ul aria-label={t("native.ideas.themeDetail.suitableFor")} className="mt-4 flex flex-wrap gap-2">
              {theme.eventTypes.map(type => (
                <li key={type} className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
                  {t(`native.ideas.eventTypes.${type}`)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div
        className="space-y-6 border-t border-border px-5 pt-6 sm:px-8"
        style={{ paddingBottom: "calc(2rem + max(env(safe-area-inset-bottom),var(--safe-area-inset-bottom,0px)))" }}
      >
        <section>
          <SectionLabel icon={Palette}>{t("native.ideas.themeDetail.palette")}</SectionLabel>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2 sm:gap-4">
            {colors.map((hex, index) => {
              const copied = feedback?.value === hex && !feedback.error;
              return (
                <button
                  type="button"
                  key={index}
                  onClick={() => copy(hex)}
                  className="overflow-hidden rounded-2xl border border-border bg-card text-foreground active:border-primary"
                  aria-label={`${t("common.copy")} ${hex.toUpperCase()}`}
                >
                  <span className="flex h-16 items-end justify-end p-2 sm:h-24" style={{ backgroundColor: hex }}>
                    <span className="grid size-8 place-items-center rounded-full border border-border bg-card">
                      {copied
                        ? <Check aria-hidden className="size-4 text-success" />
                        : <Copy aria-hidden className="size-4" />}
                    </span>
                  </span>
                  <bdi dir="ltr" className="block p-2 font-mono text-sm">{hex.toUpperCase()}</bdi>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-[20px] border border-border bg-card p-4 sm:p-6">
          <SectionLabel icon={Lightbulb}>{t("native.ideas.themeDetail.tip")}</SectionLabel>
          <p className="leading-relaxed">{t(theme.tipsKey)}</p>
        </section>

        {theme.decorationTips.length > 0 && (
          <section>
            <SectionLabel icon={PartyPopper}>{t("native.ideas.themeDetail.decoration")}</SectionLabel>
            <ul className="flex flex-wrap gap-2">
              {theme.decorationTips.map(tip => (
                <li key={tip} dir="auto" className="rounded-2xl border border-border bg-card px-3 py-2 text-sm">
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(theme.dressCode || theme.musicStyle) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {theme.dressCode && (
              <section>
                <SectionLabel icon={Shirt}>{t("native.ideas.themeDetail.dressCode")}</SectionLabel>
                <p dir="auto" className="leading-relaxed">{theme.dressCode}</p>
              </section>
            )}
            {theme.musicStyle && (
              <section>
                <SectionLabel icon={Music}>{t("native.ideas.themeDetail.music")}</SectionLabel>
                <p dir="auto" className="leading-relaxed">{theme.musicStyle}</p>
              </section>
            )}
          </div>
        )}

        {activities.length > 0 && (
          <section>
            <SectionLabel icon={Gamepad2}>{t("native.ideas.themeDetail.activities")}</SectionLabel>
            <ul className="divide-y divide-border rounded-[20px] border border-border bg-card px-4">
              {activities.map(game => {
                const playableId = ideaToPlayable[game.id];
                return (
                  <li key={game.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0 flex-[1_1_10rem]">
                      <h4 className="font-semibold">{t(game.nameKey)}</h4>
                      <GameFacts game={game} />
                    </div>
                    {playableId && !hiddenGames.has(playableId) && (
                      <button
                        type="button"
                        onClick={() => { haptics.medium(); onClose(); navigate(`/games/${playableId}`); }}
                        aria-label={`${t("native.ideas.playableCta")} · ${t(game.nameKey)}`}
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-primary px-4 py-2 text-sm font-semibold text-primary active:bg-muted"
                      >
                        <Play aria-hidden className="size-4 shrink-0 fill-current" />
                        {t("native.ideas.playableCta")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </IdeaSheet>
  );
}

export default ThemeDetailSheet;
