/**
 * EventsScreen — native "My Events" tab.
 * Archive, search and next event share the existing account-scoped list.
 */
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EventAction, EventSurface } from "@/components/dashboard/EventSurface";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useBackGuard } from "@/lib/back-guard";
import { eventGroups } from "@/lib/event-list";
import { PartyPopper, Users, Calendar, Plus, MapPin, ArrowRight, Archive, ArchiveRestore, Search, MoreVertical, Trash2, Loader2, X, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useMyEvents, type MyEvent } from "@/hooks/useMyEvents";
import { useHaptics } from "@/hooks/useHaptics";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { supabase } from "@/integrations/supabase/client";
import { eventHeroImage, eventTypeMeta } from "@/lib/event-visuals";
import { cn } from "@/lib/utils";
import { ReminderSwitch } from "@/components/native/EventReminders";

type Tab = "active" | "archived";

export default function EventsScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const { events = [], archivedEvents = [], isLoading, isError, refetch } = useMyEvents();
  const { containerRef, PullIndicator } = usePullToRefresh({
    onRefresh: async () => { await refetch(); },
  });
  const [tab, setTab] = useState<Tab>("active");
  const [query, setQuery] = useState("");
  const [actionFor, setActionFor] = useState<MyEvent | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const setArchived = async (ev: MyEvent, archive: boolean) => {
    setBusy(true);
    const { error } = await supabase
      .from("events")
      .update({ archived_at: archive ? new Date().toISOString() : null })
      .eq("id", ev.id);
    setBusy(false);
    if (error) { haptics.warning(); toast.error(t("native.events.actionError")); return; }
    haptics.success();
    toast.success(archive ? t("native.events.archived") : t("native.events.restored"));
    setActionFor(null);
    await refetch();
  };

  const softDelete = async (ev: MyEvent) => {
    setBusy(true);
    const { error } = await supabase
      .from("events")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", ev.id);
    setBusy(false);
    if (error) { haptics.warning(); toast.error(t("native.events.actionError")); return; }
    haptics.warning();
    toast.success(t("native.events.deleted"));
    setActionFor(null);
    setConfirmDelete(false);
    await refetch();
  };

  const origin = useRef<HTMLButtonElement>(null);
  function close() {
    if (busy) return;
    if (confirmDelete) setConfirmDelete(false);
    else setActionFor(null);
  }
  useBackGuard(() => { close(); return true; }, !!actionFor);

  const { next, matches, upcoming, undated, past } = eventGroups(
    tab === "active" ? events : archivedEvents, tab === "archived", query, new Date(),
  );
  const groups = (tab === "active" ? [
    { label: t("native.events.groupUpcoming"), items: upcoming },
    { label: t("native.events.groupNoDate"), items: undated },
    { label: t("native.events.groupPast"), items: past },
  ] : [{ label: "", items: matches }]).filter(group => group.items.length);

  function open(event: MyEvent) {
    haptics.light();
    navigate(`/e/${event.slug}/dashboard`);
  }

  function tools(event: MyEvent) {
    return event.is_organizer && <button type="button" aria-label={t("eventStudio.actions", { name: event.name })}
      onClick={e => { origin.current = e.currentTarget; haptics.light(); setConfirmDelete(false); setActionFor(event); }}
      className="grid size-12 shrink-0 place-items-center rounded-2xl hover:bg-foreground/10">
      <MoreVertical size={20} aria-hidden />
    </button>;
  }

  function picture(event: MyEvent, featured = false) {
    return <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br",
      eventTypeMeta(event.event_type).color, featured ? "h-28 w-full sm:h-40" : "size-14")}>
      <span className="text-2xl" aria-hidden>{eventTypeMeta(event.event_type).emoji}</span>
      <img src={eventHeroImage(event.event_type)} alt="" loading={featured ? "eager" : "lazy"}
        onError={e => { e.currentTarget.hidden = true; }} className="absolute inset-0 size-full object-cover" />
    </span>;
  }

  function date(event: MyEvent) {
    return event.event_date && <time dateTime={event.event_date} className="inline-flex items-center gap-2">
      <Calendar size={16} aria-hidden />
      {new Date(event.event_date.slice(0,10) + "T12:00:00Z").toLocaleDateString(i18n.language, {
        day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
      })}
    </time>;
  }

  const search = (value: string) => {
    setQuery(value);
    if (containerRef.current) containerRef.current.scrollTop = 0;
  };
  const error = isError && !events.length && !archivedEvents.length;
  const place = next?.venue_name?.trim() || next?.venue_address?.trim();
  return <div ref={containerRef} className="event-list native-scroll safe-top h-full bg-background [overflow-wrap:anywhere]">
    <PullIndicator />
    <div className="event-list-body mx-auto max-w-5xl space-y-4 pt-4 pb-[calc(var(--tabbar-inset)+160px)]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("native.events.title")}</h1>
        {!isLoading && !error && <span className="text-sm text-muted-foreground tabular-nums">
          {t("native.events.countSummary", { active: events.length, archived: archivedEvents.length })}
        </span>}
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="relative">
          <Search className="absolute start-4 top-1/2 -translate-y-1/2" size={18} aria-hidden />
          <input type="search" aria-label={t("native.events.searchPlaceholder")} placeholder={t("native.events.searchPlaceholder")}
            value={query} onChange={e => search(e.target.value)}
            className="event-field !ps-12 !pe-12 [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" aria-label={t("native.events.clearSearch")} onClick={() => search("")}
            className="absolute end-0 top-0 grid size-12 place-items-center"><X size={18} aria-hidden /></button>}
        </div>
        <div className="flex gap-2">
          {(["active", "archived"] as const).map(id => (
            <button type="button" key={id} aria-pressed={tab === id}
              onClick={() => { haptics.select(); setTab(id); if (containerRef.current) containerRef.current.scrollTop = 0; }}
              className="event-filter flex-1">{t(id === "active" ? "native.events.tabActive" : "native.events.tabArchived")}</button>
          ))}
        </div>
      </div>
      {isLoading ? <div role="status" className="space-y-4">
        <span className="sr-only">{t("common.loading")}</span>
        <div className="h-72 rounded-[28px] bg-muted" /><div className="h-24 rounded-[22px] bg-muted" />
      </div> : error ? <div role="alert" className="event-card space-y-4 p-5">
        <WifiOff aria-hidden /><h2 className="text-lg font-semibold">{t("native.events.loadError")}</h2>
        <p>{t("native.events.loadErrorDesc")}</p>
        <EventAction onClick={() => void refetch()}>{t("native.events.retry")}</EventAction>
      </div> : !matches.length ? <div className="event-card grid justify-items-start gap-4 p-5" role="status">
        {query.trim() ? <>
          <h2 className="text-lg font-semibold">{t("nativeGuests.noResults")}</h2>
          <button type="button" className="event-filter" onClick={() => search("")}>{t("native.events.clearSearch")}</button>
        </> : <>
          {tab === "active" ? <PartyPopper aria-hidden /> : <Archive aria-hidden />}
          <h2 className="text-lg font-semibold">{t(tab === "active" ? "native.events.noEventsTitle" : "native.events.noArchivedTitle")}</h2>
          <p>{t(tab === "active" ? "native.events.noEventsDesc" : "native.events.noArchivedDesc")}</p>
          {tab === "active" && <EventAction onClick={() => navigate("/create")}><Plus aria-hidden />{t("native.events.createEvent")}</EventAction>}
        </>}
      </div> : <>
        {next && <EventSurface large className="!gap-4"
          cover={<div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="event-label"><Calendar size={16} aria-hidden />{t("eventStudio.next")}</span>
              {tools(next)}
            </div>
            {picture(next,true)}
          </div>}
          title={next.name}
          context={<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {date(next)}
            {place && <span className="inline-flex min-w-0 items-center gap-2"><MapPin size={16} aria-hidden />{place}</span>}
          </div>}
          action={<EventAction onClick={() => open(next)}>{t("eventStudio.open")}<ArrowRight className="rtl:rotate-180" size={19} aria-hidden /></EventAction>}
        />}
        {groups.map(group => <section key={group.label} className="space-y-2">
          {group.label && <h2 className="text-base font-semibold">{group.label} <span className="text-sm text-muted-foreground tabular-nums">{group.items.length}</span></h2>}
          <div className="grid gap-2 md:grid-cols-2">
            {group.items.map(event => <div key={event.id} className="event-card flex items-center pe-1">
              <button type="button" className="flex min-w-0 flex-1 flex-wrap items-center gap-3 rounded-[22px] p-4 text-start" onClick={() => open(event)}>
                {picture(event)}
                <span className="min-w-0 flex-[1_1_7rem]">
                  <strong className="block font-semibold">{event.name}</strong>
                  {event.honoree_name && <span className="block text-xs text-muted-foreground">{t("native.events.forHonoree", {name:event.honoree_name})}</span>}
                  <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {date(event)}
                    {event.confirmed_count != null && <span className="inline-flex items-center gap-1">
                      <Users size={15} aria-hidden /><span className="sr-only">{t("nativeDashboard.participants")}</span>{event.participant_count}
                    </span>}
                    {event.is_organizer && <span className="event-status bg-muted text-foreground">{t("native.events.host")}</span>}
                  </span>
                </span>
              </button>
              {tools(event)}
            </div>)}
          </div>
        </section>)}
      </>}
      {tab === "active" && !query.trim() && <ReminderSwitch />}
    </div>

    <Sheet open={!!actionFor} onOpenChange={value => { if (!value) close(); }}>
      <SheetContent side="bottom" className="event-sheet mx-auto max-w-lg rounded-t-[28px] bg-background px-5"
        onCloseAutoFocus={e => { if (origin.current?.isConnected) { e.preventDefault(); origin.current.focus({preventScroll:true}); } }}>
        <SheetTitle className="pe-12 text-start">{actionFor?.name}</SheetTitle>
        <SheetDescription className="mb-4 text-start">{t(confirmDelete ? "native.events.deleteConfirm" : "native.events.manageSub")}</SheetDescription>
        {actionFor && <div className="grid gap-2">
          {confirmDelete ? <>
            <button type="button" className="event-filter" disabled={busy} onClick={() => setConfirmDelete(false)}>{t("common.cancel")}</button>
            <button type="button" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-red-800 text-white"
              disabled={busy} onClick={() => void softDelete(actionFor)}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}{t("native.events.delete")}
            </button>
          </> : <>
            <button type="button" className="event-filter" disabled={busy} onClick={() => void setArchived(actionFor, !actionFor.archived_at)}>
              {actionFor.archived_at ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
              {t(actionFor.archived_at ? "native.events.restore" : "native.events.archive")}
            </button>
            <button type="button" className="flex min-h-12 items-center justify-center gap-2 text-red-800 dark:text-red-300" disabled={busy} onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden />{t("native.events.delete")}
            </button>
          </>}
        </div>}
      </SheetContent>
    </Sheet>
  </div>;
}
