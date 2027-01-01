/**
 * NativeEventSchedule — "Zeitplan" tab for the Event Dashboard.
 * Vertical timeline per day with expand-on-tap cards. Organisers add, edit
 * and delete activities on any day; everyone else reads the plan.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScheduleGames } from "@/components/dashboard/ScheduleGames";
import { useQueryClient } from "@tanstack/react-query";
import { useEventAddRequest, type EventAddRequestProps } from "@/hooks/useEventAddRequest";
import { useEventClock } from "@/hooks/useEventClock";
import { nativeScheduleKey, useNativeSchedule } from "@/hooks/useNativeSchedule";
import { useTranslation } from "react-i18next";
import { EventAction, EventSurface } from "@/components/dashboard/EventSurface";
import { ScheduleIcon } from "@/components/dashboard/ScheduleIcon";
import { liveActivity, localEventDay } from "@/lib/schedule-focus";
import { minuteOfDay } from "@/lib/schedule-games";
import { AlertTriangle, Calendar, ChevronDown, Clock, MapPin, Pencil, Plus, Receipt, User } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  dayAfter, formatMoney, groupCost, isoDay, overlappingIds, plannedTotal,
} from "@/lib/schedule-utils";
import { AddExpenseSheet } from "@/components/expenses-v2/AddExpenseSheet";
import NativeScheduleActivityForm, { type ActivityDraft, type ScheduleActivity } from "./NativeScheduleActivityForm";

interface NativeEventScheduleProps extends EventAddRequestProps {
  eventId?: string;
  eventSlug: string;
  eventName: string;
  timezone?: string | null;
  agendaDay?: string | null;
  agendaVisit?: string;
  /** Organisers plan; guests read. The database enforces the same rule. */
  canManage: boolean;
  participants: { id: string; name: string; status?: string }[];
  /** The event's currency for new activities. */
  currency: string;
  /** May this person enter expenses? Then a planned cost can be recorded as a real one. */
  canRecordExpense: boolean;
  /** This person's own participant row: the default payer of a recorded expense. */
  currentParticipantId?: string;
}

export default function NativeEventSchedule({
  eventId: expectedId, eventSlug, eventName, timezone, agendaDay, agendaVisit, canManage,
  participants, currency, canRecordExpense, currentParticipantId, addRequest, onAddConsumed,
}: NativeEventScheduleProps) {
  const { t, i18n } = useTranslation();
  const haptics = useHaptics();
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!agendaDay) return;
    setSelectedDate(agendaDay);
    const panel = body.current?.closest(".event-panel");
    if (panel) panel.scrollTop = 0;
  }, [agendaDay, agendaVisit]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  /** null = closed; "new" = add on `formDate`; otherwise the activity being edited. */
  const [formFor, setFormFor] = useState<ScheduleActivity | "new" | null>(null);
  const [formDate, setFormDate] = useState("");
  const [busy, setBusy] = useState(false);
  /** Planned cost being turned into a real expense; the estimate itself is never an expense. */
  const [expenseFor, setExpenseFor] = useState<ScheduleActivity | null>(null);

  const queryKey = nativeScheduleKey(eventSlug);
  const { data, isPending: loading, isError, refetch } = useNativeSchedule(eventSlug);
  const scheduleData = expectedId && data?.eventId !== expectedId ? undefined : data;

  const eventId = scheduleData?.eventId ?? null;
  const eventDate = scheduleData?.eventDate ?? null;
  const allActivities = useMemo(() => scheduleData?.activities ?? [], [scheduleData]);

  /* ---------- Days: the event day plus every day that has an activity ---------- */
  const dayDates = useMemo(() => {
    const days = new Set(allActivities.map((activity) => activity.dayDate));
    if (eventDate) days.add(eventDate);
    return [...days].sort();
  }, [allActivities, eventDate]);

  const now = useEventClock();
  const today = localEventDay(now, timezone) ?? isoDay(new Date(now));
  const activeDate = selectedDate && dayDates.includes(selectedDate) ? selectedDate
    : dayDates.includes(today) ? today
    : eventDate && dayDates.includes(eventDate) ? eventDate
    : dayDates[0] ?? null;
  const activities = useMemo(() => allActivities.filter((activity) => activity.dayDate === activeDate), [allActivities, activeDate]);
  const live = useMemo(() => liveActivity(activities, activeDate, timezone, now), [activities, activeDate, timezone, now]);
  const overlapping = useMemo(() => overlappingIds(activities), [activities]);
  const minutes = useMemo(() => new Intl.NumberFormat(i18n.language, { style: "unit", unit: "minute" }), [i18n.language]);
  const dayTotal = useMemo(() => plannedTotal(activities, participants.length), [activities, participants.length]);
  const expensePrefill = useMemo(() => expenseFor ? {
    amount: groupCost(expenseFor, participants.length),
    description: expenseFor.title,
    date: expenseFor.dayDate,
  } : undefined, [expenseFor, participants.length]);
  const personName = useCallback((id: string | null) => participants.find((person) => person.id === id)?.name ?? null, [participants]);

  const toggleExpand = (id: string) => {
    haptics.light();
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const openCreate = (day: string, feedback = true) => {
    if (feedback) haptics.medium();
    setFormDate(day);
    setFormFor("new");
  };

  const newActivityDate = activeDate ?? eventDate ?? today;
  const { trigger } = useEventAddRequest({
    addRequest, onAddConsumed, loading, failed: isError,
    canAdd: canManage && (loading || !!eventId),
    open: () => {
      if (formFor || expenseFor || busy) return;
      const panel = body.current?.closest(".event-panel");
      if (panel) panel.scrollTop = 0;
      // Respect any subsequent manual day selection, even after a deep link.
      openCreate(newActivityDate, false);
    },
    close: () => setFormFor(null),
  });
  useEffect(() => {
    if (!canRecordExpense || !eventId) setExpenseFor(null);
  }, [canRecordExpense, eventId]);

  const editing = formFor && formFor !== "new" ? formFor : null;

  const handleSave = async (draft: ActivityDraft) => {
    if (!canManage || !eventId || busy) return;
    setBusy(true);
    const row = {
      title: draft.title,
      day_date: draft.dayDate,
      start_time: draft.startTime || null,
      end_time: draft.endTime || null,
      category: draft.category,
      notes: draft.notes || null,
      location: draft.location || null,
      estimated_cost: draft.estimatedCost,
      cost_per_person: draft.costPerPerson,
      currency: editing?.currency ?? currency,
      responsible_participant_id: draft.responsibleId,
    };
    // `.select` returns the written rows: a write the database silently
    // refused (no permission) comes back empty and must not look saved.
    const { data, error } = editing
      ? await supabase.from("schedule_activities").update(row).eq("id", editing.id).select("id")
      : await supabase.from("schedule_activities").insert({ event_id: eventId, ...row }).select("id");
    if (error || !data?.length) {
      setBusy(false);
      haptics.warning();
      toast.error(t("nativeSchedule.saveFailed"));
      return;
    }
    await queryClient.invalidateQueries({ queryKey });
    window.dispatchEvent(new Event('eventbliss:agenda-change'));
    setBusy(false);
    haptics.success();
    setSelectedDate(draft.dayDate);
    setFormFor(null);
  };

  const handleDelete = async () => {
    if (!canManage || !editing || busy) return;
    setBusy(true);
    const { data, error } = await supabase.from("schedule_activities").delete().eq("id", editing.id).select("id");
    if (error || !data?.length) {
      setBusy(false);
      haptics.warning();
      toast.error(t("nativeSchedule.deleteFailed"));
      return;
    }
    await queryClient.invalidateQueries({ queryKey });
    window.dispatchEvent(new Event('eventbliss:agenda-change'));
    setBusy(false);
    setExpandedId(null);
    setFormFor(null);
    toast.success(t("nativeSchedule.deleted"));
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  const formatDay = (day: string) => new Date(day + "T12:00:00").toLocaleDateString(i18n.language, {
    weekday: "short", day: "numeric", month: "long", year: "numeric",
  });

  if (loading) return <div aria-busy="true" className="space-y-4">
    <div className="h-40 rounded-[28px] bg-muted" />
    {[1, 2, 3].map(key => <div key={key} className="event-card h-24 space-y-3 p-4">
      <div className="h-4 w-2/3 rounded bg-muted" />
      <div className="h-4 w-1/3 rounded bg-muted" />
    </div>)}
  </div>;

  const retry = <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-4 p-4">
    {t(isError ? "nativeSchedule.loadError" : "nativeDashboard.notFound")}
    <button type="button" className="event-filter" onClick={() => void refetch()}>{t("common.retry")}</button>
  </div>;
  if (!eventId) return retry;

  return (
    <div ref={body} className="space-y-4 [overflow-wrap:anywhere]">
      {isError && retry}
      <EventSurface
        label={live ? t(`eventStudio.responses.${live.state}`) : undefined}
        icon={Clock}
        title={live
          ? <><bdi className="event-accent tabular-nums">{live.item.startTime}</bdi> {live.item.title}</>
          : dayDates.length === 1 && activeDate ? formatDay(activeDate) : t("eventStudio.responses.todayItems")}
        context={live?.item.location && <span className="flex items-center gap-2"><MapPin size={16} aria-hidden />{live.item.location}</span>}
        action={canManage && <EventAction ref={trigger} onClick={() => openCreate(newActivityDate)}>
          <Plus aria-hidden size={18} />{t("eventStudio.responses.addActivity")}
        </EventAction>}
      />
      {(dayDates.length > 1 || (activeDate && (live || canManage))) && (
        <div className="flex flex-wrap items-center gap-2">
          {dayDates.length === 1 && !live && <h3 className="text-lg font-semibold leading-tight">{t("eventStudio.responses.todayItems")}</h3>}
          {dayDates.length > 1 ? (
            <select className="event-field flex-[1_1_12rem]" aria-label={t("planner.form.date")}
              value={activeDate ?? ""} onChange={(e) => {
                haptics.select();
                setSelectedDate(e.target.value);
                setExpandedId(null);
              }}>
              {dayDates.map(day => <option key={day} value={day}>{formatDay(day)}</option>)}
            </select>
          ) : live && activeDate && <span className="flex items-center gap-2 text-sm font-semibold">
            <Calendar aria-hidden size={18} />{formatDay(activeDate)}
          </span>}
          {canManage && <button type="button" className="event-filter ms-auto"
            onClick={() => openCreate(dayAfter(dayDates[dayDates.length - 1]))}>
            <Plus size={16} aria-hidden />{t("nativeSchedule.addDay")}
          </button>}
        </div>
      )}

      {activities.length === 0 ? (
        <div className="event-card space-y-2 p-4">
          <h3 className="text-base font-semibold">{t(allActivities.length ? "nativeSchedule.noActivitiesDay" : "nativeSchedule.noActivities")}</h3>
          {!canManage && <p className="text-sm text-muted-foreground">{t("nativeSchedule.noActivitiesGuest")}</p>}
        </div>
      ) : (
        <ol className="relative space-y-4 border-s border-border ps-5 ms-1" key={activeDate}>
          {activities.map(act => {
            const expanded = expandedId === act.id;
            const details = [act.description, act.notes].filter(Boolean).join("\n\n");
            const responsible = personName(act.responsibleId);
            const estimate = act.estimatedCost != null ? formatMoney(act.estimatedCost, act.currency, i18n.language) : null;
            const recordable = canRecordExpense && (act.estimatedCost ?? 0) > 0;
            const hasDetails = !!(details || act.location || canManage || recordable);
            const highlighted = live?.item.id === act.id;
            const start = minuteOfDay(act.startTime);
            const end = minuteOfDay(act.endTime);
            const summary = <>
              <span className="flex flex-wrap items-center gap-2">
                <bdi dir="ltr" className="text-base font-semibold tabular-nums">
                  {act.startTime ?? "–"}{act.endTime && `–${act.endTime}`}
                </bdi>
                {start !== undefined && end !== undefined && end > start &&
                  <span className="text-sm text-muted-foreground">{minutes.format(end - start)}</span>}
                {overlapping.has(act.id) && <span className="event-status bg-amber-500/15 text-amber-900 dark:text-amber-200">
                  <AlertTriangle size={14} aria-hidden />{t("nativeSchedule.overlap")}
                </span>}
                {hasDetails && <ChevronDown size={18} aria-hidden className={cn("ms-auto motion-safe:transition-transform", expanded && "rotate-180")} />}
              </span>
              <span className="block text-lg font-semibold leading-tight">{act.title}</span>
              {act.location && !expanded && <span className="flex items-center gap-2 text-sm">
                <MapPin aria-hidden size={16}/>{act.location}
              </span>}
              <span className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground empty:hidden">
                {act.category !== "other" && <span className="flex items-center gap-2"><ScheduleIcon category={act.category} />{t(`nativeSchedule.categories.${act.category}`)}</span>}
                {responsible && <span className="flex min-w-0 items-center gap-2"><User size={16} aria-hidden />{responsible}</span>}
                {estimate && <span className="tabular-nums">{t("nativeSchedule.plannedTotal")} · {act.costPerPerson ? t("nativeSchedule.perPersonAmount", { amount: estimate }) : estimate}</span>}
              </span>
            </>;
            return <li key={act.id} className="event-card relative" aria-current={highlighted && live?.state === "now" ? "time" : undefined}>
              <span aria-hidden className={cn("absolute -start-[27px] top-6 size-3 rounded-full ring-4 ring-background",
                highlighted ? "bg-primary" : "bg-muted-foreground")} />
              {hasDetails ? (
                <button type="button" className="w-full space-y-2 rounded-[inherit] p-4 text-start hover:bg-muted/40"
                  aria-expanded={expanded} onClick={() => toggleExpand(act.id)}>{summary}</button>
              ) : <div className="space-y-2 p-4">{summary}</div>}
              {hasDetails && expanded && (
                <div className="space-y-3 border-t p-4">
                  {details && <p className="whitespace-pre-line text-sm leading-relaxed">{details}</p>}
                  {act.location && <a href={`https://maps.google.com/?q=${encodeURIComponent(act.location)}`}
                    target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center gap-2 text-sm underline underline-offset-2">
                    <MapPin size={16} aria-hidden />{act.location}
                  </a>}
                  {(canManage || recordable) && <div className="flex flex-wrap gap-2">
                    {canManage && <button type="button" className="event-filter" onClick={() => { haptics.light(); setFormFor(act); }}>
                      <Pencil size={16} aria-hidden />{t("common.edit")}
                    </button>}
                    {recordable && <button type="button" className="event-filter" onClick={() => { haptics.light(); setExpenseFor(act); }}>
                      <Receipt size={16} aria-hidden />{t("nativeSchedule.recordExpense")}
                    </button>}
                  </div>}
                </div>
              )}
            </li>;
          })}
        </ol>
      )}

      {dayTotal && <div className="event-card flex flex-wrap items-center justify-between gap-2 p-4">
        <span className="text-sm text-muted-foreground">{t("nativeSchedule.plannedTotal")}</span>
        <span className="text-base font-semibold tabular-nums">{formatMoney(dayTotal.amount, dayTotal.currency, i18n.language)}</span>
      </div>}

      {canManage && <ScheduleGames eventId={eventId} eventName={eventName} day={newActivityDate} currency={currency}
        players={participants.filter(p => p.status !== "declined").length}
        activities={allActivities.map(a => ({day_date:a.dayDate, start_time:a.startTime, end_time:a.endTime, description:a.description}))}
        onSaved={async day => { await queryClient.invalidateQueries({ queryKey }); setSelectedDate(day); }} />}

      {canRecordExpense && (
        <AddExpenseSheet
          open={expenseFor !== null}
          onClose={() => setExpenseFor(null)}
          eventId={eventId}
          participants={participants}
          currency={expenseFor?.currency ?? currency}
          defaultPayerId={currentParticipantId}
          prefill={expensePrefill}
        />
      )}

      <NativeScheduleActivityForm
        open={canManage && formFor !== null}
        activity={editing}
        defaultDate={formDate || newActivityDate}
        eventDate={eventDate}
        people={participants}
        currency={currency}
        busy={busy}
        onClose={() => setFormFor(null)}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}
