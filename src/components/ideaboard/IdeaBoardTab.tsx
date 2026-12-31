/**
 * IdeaBoardTab — collaborative moodboard ("Ideenboard") for an event.
 * Header with add button + organizer settings, category filter chips, a
 * masonry grid of pins, and the add / detail / settings sheets.
 */
import { useMemo, useState } from "react";
import { EventAction } from "@/components/dashboard/EventSurface";
import { useTranslation } from "react-i18next";
import { Plus, Settings, Sparkles, FileDown, LayoutGrid, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useIdeaBoard, type BoardPin, type PinCategory } from "@/hooks/useIdeaBoard";
import { Button } from "@/components/ui/button";
import { CATEGORY_LIST } from "./categories";
import { IdeaCategoryIcon } from "./IdeaCategoryIcon";
import { PinCard } from "./PinCard";
import { AddPinSheet } from "./AddPinSheet";
import { PinDetailSheet } from "./PinDetailSheet";
import { BoardSettingsSheet } from "./BoardSettingsSheet";
import { AiIdeasSheet } from "./AiIdeasSheet";
import { MoodboardPrint } from "./MoodboardPrint";

interface IdeaBoardTabProps {
  active?: boolean;
  event: {
    id: string;
    name: string;
    event_type?: string;
    honoree_name?: string;
    created_by?: string;
  };
}

type CategoryFilter = "all" | PinCategory;

export function IdeaBoardTab({ event, active = true }: IdeaBoardTabProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const haptics = useHaptics();
  const b = useIdeaBoard(event.id);

  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailPin, setDetailPin] = useState<BoardPin | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const isOrganizer = !!user?.id && event.created_by === user.id;

  const filtered = useMemo(
    () => (filter === "all" ? b.pins : b.pins.filter((p) => p.category === filter)),
    [b.pins, filter],
  );

  // keep the open detail pin in sync with fresh data (reaction/comment counts)
  const liveDetailPin = useMemo(
    () => (detailPin ? b.pins.find((p) => p.id === detailPin.id) ?? null : null),
    [detailPin, b.pins],
  );

  // The sheet itself handles the 402 / premium wall gracefully, so we just open it.
  const handleAi = () => {
    haptics.medium();
    setAiOpen(true);
  };

  const handleExport = () => {
    if (!b.isPremium) {
      toast.error(t("ideaBoard.premiumOnly", "Premium-Funktion"));
      return;
    }
    haptics.light();
    window.print();
  };

  const boardTitle = b.board?.title || t("ideaBoard.title");

  const canContribute = isOrganizer || (b.board?.contribute_mode === "contribute" &&
    (!!user && !user.is_anonymous || !!b.board.guests_can_pin));
  const retry = <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
    {t("ideaBoard.error")}
    <Button className="min-h-12" variant="outline" onClick={() => void b.reload()}>{t("ideaBoard.retry")}</Button>
  </div>;

  if (!b.board) {
    if (b.error) return retry;
    return <div role="status" className="space-y-4">
      <span className="sr-only">{t("common.loading")}</span>
      <div className="h-24 rounded-[22px] bg-muted motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[0, 1, 2, 3].map(n => <div key={n} className="h-48 rounded-[22px] bg-muted motion-safe:animate-pulse" />)}
      </div>
    </div>;
  }
  if (!isOrganizer && b.board.contribute_mode === "private") {
    return <p role="status" className="event-card flex items-center gap-2 p-4">
      <LockKeyhole className="size-5" aria-hidden />{t("ideaBoard.settings.modePrivateHint")}
    </p>;
  }

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_12rem]">
          <h2 className="text-xl font-semibold leading-tight tracking-tight">{boardTitle}</h2>
          <p className="mt-1 text-sm text-foreground/75">
            {b.error ? "—" : t("ideaBoard.pinCount", { count: b.pins.length })}
            {canContribute && !b.error && !b.isPremium && " · " + t("eventStudio.expenses.limit", {
              count: b.myPinCount, limit: b.freePinLimit,
            })}
            {!canContribute && " · " + t("eventStudio.expenses.readOnly")}
          </p>
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1 max-sm:w-full">
          {canContribute && <EventAction className="flex-1 sm:flex-none" disabled={!!b.error}
            onClick={() => { haptics.medium(); setAddOpen(true); }}>
            {b.canAddPin ? <Plus className="size-5" aria-hidden /> : <LockKeyhole className="size-5" aria-hidden />}
            {t("ideaBoard.addIdea")}
          </EventAction>}
          <div className="flex flex-wrap items-center">
            {canContribute && <button type="button" className="grid size-12 place-items-center rounded-2xl hover:bg-muted"
              onClick={handleAi} title={t("ideaBoard.aiIdeas")} aria-label={t("ideaBoard.aiIdeas")}>
              <Sparkles className="size-5" aria-hidden />
            </button>}
            <button type="button" disabled={!!b.error} className="relative grid size-12 place-items-center rounded-2xl hover:bg-muted disabled:opacity-60"
              onClick={handleExport} title={t("ideaBoard.pdfExport")}
              aria-label={t("ideaBoard.pdfExport") + (b.isPremium ? "" : " · " + t("ideaBoard.premiumOnly"))}>
              <FileDown className="size-5" aria-hidden />
              {!b.isPremium && <LockKeyhole aria-hidden className="absolute end-1 top-1 size-3" />}
            </button>
            {isOrganizer && <button type="button" className="grid size-12 place-items-center rounded-2xl hover:bg-muted"
              onClick={() => { haptics.light(); setSettingsOpen(true); }}
              title={t("ideaBoard.settings.title")} aria-label={t("ideaBoard.settings.title")}>
              <Settings className="size-5" aria-hidden />
            </button>}
          </div>
        </div>
      </header>

      {b.error && retry}
      <div className="event-rail" role="group" aria-label={t("ideaBoard.categoryLabel")}>
        {(["all", ...CATEGORY_LIST.map(c => c.key)] as const).map(category => {
          const all = category === "all";
          const count = all ? b.pins.length : b.pins.filter(pin => pin.category === category).length;
          return <button key={category} type="button" className="event-filter shrink-0" aria-pressed={filter === category}
            onClick={() => { if (filter !== category) { haptics.select(); setFilter(category); } }}>
            {all ? <LayoutGrid aria-hidden className="size-4" /> : <IdeaCategoryIcon category={category} className="size-4" />}
            {all ? t("ideaBoard.filterAll") : t(`ideaBoard.categories.${category}`)}
            {!b.error && <span className="text-xs tabular-nums">{count}</span>}
          </button>;
        })}
      </div>

      {filtered.length === 0 ? !b.error && (
        <div role="status" className="event-card p-6 text-center">
          <h3 className="text-base font-semibold">
            {t(filter === "all" ? "ideaBoard.emptyTitle" : "ideaBoard.emptyFilterTitle")}
          </h3>
          {filter !== "all" ? (
            <button type="button" className="event-filter mt-4" onClick={() => setFilter("all")}>{t("common.reset")}</button>
          ) : canContribute && <p className="mt-2 text-sm text-foreground/75">{t("ideaBoard.emptyBody")}</p>}
        </div>
      ) : (
        <div className="columns-[9.5rem] gap-3 md:columns-3 lg:columns-4">
          {filtered.map(pin => (
            <PinCard
              key={pin.id}
              pin={pin}
              canDelete={!!user && (pin.created_by === user.id || isOrganizer)}
              onOpen={() => { haptics.light(); setDetailPin(pin); }}
              onReact={() => b.toggleReaction(pin.id)}
              onDelete={() => b.deletePin(pin.id)}
            />
          ))}
        </div>
      )}

      {/* ---- Sheets ---- */}
      <AddPinSheet
        open={active && canContribute && addOpen}
        onOpenChange={setAddOpen}
        canAddPin={b.canAddPin}
        freePinLimit={b.freePinLimit}
        onAdd={b.addPin}
        onUpgrade={() => {
          setAddOpen(false);
          toast(t("ideaBoard.upgradeSoon"));
        }}
      />

      <PinDetailSheet
        key={detailPin?.id}
        pin={active ? liveDetailPin : null}
        onClose={() => setDetailPin(null)}
        onReact={(id) => b.toggleReaction(id)}
        loadComments={b.loadComments}
        addComment={b.addComment}
      />

      {isOrganizer && b.board && (
        <BoardSettingsSheet
          open={active && settingsOpen}
          onOpenChange={setSettingsOpen}
          board={b.board}
          onSave={b.updateBoardSettings}
        />
      )}

      <AiIdeasSheet
        open={active && canContribute && aiOpen}
        onOpenChange={setAiOpen}
        event={event}
        freePinLimit={b.freePinLimit}
        onPin={b.addPin}
        onUpgrade={() => {
          setAiOpen(false);
          toast(t("ideaBoard.upgradeSoon"));
        }}
      />

      {active && <MoodboardPrint title={boardTitle} eventName={event.name} pins={b.pins} />}
    </div>
  );
}
