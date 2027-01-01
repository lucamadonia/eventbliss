import { useEffect, useMemo, useRef, useState } from "react";
import { useWebSchedule, type Activity, type PlannerComment } from "@/hooks/useWebSchedule";
import { useTranslation } from "react-i18next";
import { formatMoney, plannedTotal } from "@/lib/schedule-utils";
import { EventAction, EventSurface } from "./EventSurface";
import { format, parseISO, addDays, isValid } from "date-fns";
import { de, enUS, es, fr, it, nl, pt, pl, tr, ar, Locale } from "date-fns/locale";
import {
  Plus,
  Calendar,
  Download,
  FileText,
  CalendarDays,
  ChevronDown,
  CalendarPlus,
  LayoutList,
  LayoutGrid,
} from "lucide-react";
import { ActivityCard } from "./ActivityCard";
import { ScheduleGames } from "./ScheduleGames";
import { ActivityForm } from "./ActivityForm";
import { VisualScheduleCalendar } from "./VisualScheduleCalendar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { CATEGORY_KEYS, type ActivityCategory } from "@/lib/category-config";
import { downloadICalFile } from "@/lib/ical-generator";
import { openPrintableAgenda } from "@/lib/pdf-export";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { useIsMobile } from "@/hooks/use-mobile";

interface PrefillTime {
  start: string;
  end: string;
}

interface Participant {
  id: string;
  name: string;
  role: string;
  status?: string;
}

interface PlannerTabProps {
  event: {
    id: string;
    name: string;
    event_date: string | null;
    currency?: string;
  };
  participants: Participant[];
  /** Organisers plan; everyone else reads and comments. The database enforces the same rule. */
  canManage?: boolean;
  todayRequest?: number;
}

const localeMap: Record<string, Locale> = {
  de: de,
  en: enUS,
  es: es,
  fr: fr,
  it: it,
  nl: nl,
  pt: pt,
  pl: pl,
  tr: tr,
  ar: ar,
};

// Map activity category to expense category
export const PlannerTab = ({ event, participants, canManage = false, todayRequest }: PlannerTabProps) => {
  const { t, i18n } = useTranslation();
  const isMobile = useIsMobile();
  const { query, updateActivity } = useWebSchedule(event.id, canManage);
  const { data, isFetching: isLoading, isError: loadError, refetch: fetchActivities } = query;
  const hasLoaded = !!data;
  const activities = data?.activities ?? [];
  const comments = useMemo(() => {
    const byActivity: Record<string, PlannerComment[]> = {};
    for (const comment of data?.comments ?? []) {
      const participant = participants.find(p => p.id === comment.participant_id);
      (byActivity[comment.activity_id] ??= []).push({
        ...comment, participant_name: participant?.name || t("common.unknown"),
      });
    }
    return byActivity;
  }, [data, participants, t]);
  const [showForm, setShowForm] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategory | 'all'>('all');
  const [customDates, setCustomDates] = useState<string[]>([]);
  // useIsMobile resolves after the first render. Follow it until the user chooses.
  const [preferredView, setViewMode] = useState<"list" | "calendar" | null>(null);
  const viewMode = preferredView ?? (isMobile ? "list" : "calendar");
  const [prefillTime, setPrefillTime] = useState<PrefillTime | null>(null);

  const currentLocale = localeMap[i18n.language] || de;

  // Generate dates based on event date, custom dates, or activities
  const getEventDates = () => {
    const allDates = new Set<string>();

    if (event.event_date) {
      const baseDate = parseISO(event.event_date);
      if (isValid(baseDate)) {
        allDates.add(format(addDays(baseDate, -1), "yyyy-MM-dd"));
        allDates.add(format(baseDate, "yyyy-MM-dd"));
        allDates.add(format(addDays(baseDate, 1), "yyyy-MM-dd"));
      }
    }

    activities.forEach((a) => {
      if (a.day_date) {
        allDates.add(a.day_date);
      }
    });

    customDates.forEach((d) => allDates.add(d));

    if (allDates.size === 0) {
      const today = new Date();
      allDates.add(format(today, "yyyy-MM-dd"));
    }

    return Array.from(allDates).sort();
  };

  const eventDates = getEventDates();

  useEffect(() => {
    if (!selectedDate && eventDates.length > 0) {
      if (event.event_date && eventDates.includes(event.event_date)) {
        setSelectedDate(event.event_date);
      } else {
        setSelectedDate(eventDates[0]);
      }
    }
  }, [eventDates, event.event_date, selectedDate]);

  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!todayRequest || !event.event_date) return;
    setSelectedDate(event.event_date.slice(0, 10));
    const panel = body.current?.closest(".event-panel");
    if (panel) panel.scrollTop = 0;
  }, [todayRequest, event.event_date]);

  const handleSaveActivity = async (activityData: Partial<Activity>) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast({
        title: t('planner.authRequired'),
        description: t('planner.loginToAdd'),
        variant: "destructive",
      });
      return;
    }

    try {
      let savedActivityId: string | null = null;

      if (editingActivity) {
        const { data: updated, error } = await supabase
          .from("schedule_activities")
          .update(activityData)
          .eq("id", editingActivity.id)
          .select("id");

        if (error) throw error;
        // A write the database refused (no permission) comes back empty and must not look saved.
        if (!updated?.length) throw new Error("row-level security: update refused");
        savedActivityId = editingActivity.id;
        toast({ title: t('common.success'), description: t('planner.activityUpdated') });
      } else {
        if (!activityData.day_date || !activityData.title?.trim()) throw new Error(t("common.error"));
        const { data: insertedData, error } = await supabase
          .from("schedule_activities")
          .insert([{ ...activityData, day_date:activityData.day_date, title:activityData.title, event_id: event.id }])
          .select()
          .single();

        if (error) throw error;
        savedActivityId = insertedData?.id;
        toast({ title: t('common.success'), description: t('planner.activityCreated') });

        // A planned cost is an estimate. It is not written to the expenses:
        // those hold what somebody really paid (entered in the expenses tab).
      }

      setShowForm(false);
      setEditingActivity(null);
      fetchActivities();
    } catch (error) {
      console.error("Error saving activity:", error);

      if (error.code === '42501' || error.message?.includes('row-level security')) {
        toast({
          title: t('planner.authRequired'),
          description: t('planner.loginToAdd'),
          variant: "destructive",
        });
      } else {
        toast({
          title: t('common.error'),
          description: t('planner.saveError'),
          variant: "destructive",
        });
      }
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    try {
      const { data: removed, error } = await supabase
        .from("schedule_activities")
        .delete()
        .eq("id", activityId)
        .select("id");

      if (error) throw error;
      if (!removed?.length) throw new Error("delete refused");
      toast({ title: t('common.success'), description: t('planner.activityDeleted') });
      fetchActivities();
    } catch (error) {
      console.error("Error deleting activity:", error);
      toast({
        title: t('common.error'),
        description: t('planner.deleteError'),
        variant: "destructive",
      });
    }
  };

  const handleAddComment = async (activityId: string, content: string, participantId: string) => {
    try {
      const { error } = await supabase
        .from("activity_comments")
        .insert({
          activity_id: activityId,
          participant_id: participantId,
          content,
        });

      if (error) throw error;
      fetchActivities();
    } catch (error) {
      console.error("Error adding comment:", error);
      toast({
        title: t('common.error'),
        description: t('planner.commentError'),
        variant: "destructive",
      });
    }
  };

  const handleAddDate = (date: Date | undefined) => {
    if (date) {
      const dateStr = format(date, "yyyy-MM-dd");
      if (!customDates.includes(dateStr) && !eventDates.includes(dateStr)) {
        setCustomDates([...customDates, dateStr]);
        setSelectedDate(dateStr);
      } else {
        setSelectedDate(dateStr);
      }
    }
  };

  const handleExportIcal = () => {
    downloadICalFile(activities, { name: event.name, id: event.id });
    toast({ title: t('common.success'), description: t('planner.export.icalDownloaded') });
  };

  const handleExportPdf = () => {
    openPrintableAgenda(activities, { name: event.name, id: event.id, event_date: event.event_date }, i18n.language);
  };

  const activitiesForDate = selectedDate
    ? activities.filter((a) => {
        const dateMatch = a.day_date === selectedDate;
        const categoryMatch = selectedCategory === 'all' || a.category === selectedCategory;
        return dateMatch && categoryMatch;
      })
    : [];

  const allActivitiesForDate = selectedDate
    ? activities.filter((a) => a.day_date === selectedDate)
    : [];

  const total = plannedTotal(allActivitiesForDate.map(a => ({
    estimatedCost: a.estimated_cost, costPerPerson: a.cost_per_person, currency: a.currency || event.currency || "EUR",
  })), participants.length);

  if (isLoading && !hasLoaded) {
    return <div aria-busy="true" className="space-y-4">
      <div className="h-36 rounded-[28px] bg-muted" />
      <div className="h-24 rounded-[22px] bg-muted" />
    </div>;
  }

  const retry = <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-4 p-4">
    {t("planner.loadError")}
    <button className="event-filter" type="button" onClick={() => void fetchActivities()} disabled={isLoading}>{t("common.retry")}</button>
  </div>;
  if (!hasLoaded && loadError) return retry;

  return (
    <div ref={body} className="space-y-4 [overflow-wrap:anywhere]">
      {loadError && retry}
      <EventSurface
        title={t("eventStudio.responses.todayItems")}
        action={canManage && <EventAction onClick={() => { setEditingActivity(null); setShowForm(true); }}>
          <Plus aria-hidden size={18} />{t("eventStudio.responses.addActivity")}
        </EventAction>}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="event-filter" aria-label={t("planner.viewMode.list")} aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>
          <LayoutList aria-hidden size={18} />{t("planner.viewMode.list")}
        </button>
        <button type="button" className="event-filter" aria-label={t("planner.viewMode.calendar")} aria-pressed={viewMode === "calendar"} onClick={() => setViewMode("calendar")}>
          <LayoutGrid aria-hidden size={18} />{t("planner.viewMode.calendar")}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" aria-label={t("planner.export.title")} className="ms-auto h-auto min-h-12 min-w-12 whitespace-normal rounded-2xl px-3">
              <Download aria-hidden size={18} /><span className="hidden sm:inline">{t("planner.export.title")}</span><ChevronDown className="hidden sm:inline" aria-hidden size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportPdf} className="min-h-12">
              <FileText aria-hidden className="me-2 size-4" />{t("planner.export.pdf")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportIcal} className="min-h-12">
              <CalendarDays aria-hidden className="me-2 size-4" />{t("planner.export.ical")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <VisualScheduleCalendar
          canManage={canManage}
          selectedDate={selectedDate}
          onDayChange={setSelectedDate}
          activities={activities}
          eventDates={eventDates}
          participants={participants}
          currency={event.currency || 'EUR'}
          onActivityClick={(activity) => {
            if (!canManage) return;
            const fullActivity = activities.find(a => a.id === activity.id);
            if (fullActivity) {
              setEditingActivity(fullActivity);
              setShowForm(true);
            }
          }}
          onTimeSlotClick={(date, timeData) => {
            if (!canManage) return;
            setSelectedDate(date);
            // Parse time data (format: "HH:MM|HH:MM" for start|end)
            if (timeData.includes('|')) {
              const [start, end] = timeData.split('|');
              setPrefillTime({ start, end });
            } else {
              setPrefillTime({ start: timeData, end: "" });
            }
            setEditingActivity(null);
            setShowForm(true);
          }}
          onActivityMove={async (activityId, newDate, newStartTime, newEndTime) => {
            if (!canManage) return;
            try {
              const { data: moved, error } = await supabase
                .from("schedule_activities")
                .update({
                  day_date: newDate,
                  start_time: newStartTime,
                  end_time: newEndTime,
                })
                .eq("id", activityId)
                .select("id");

              if (error) throw error;
              if (!moved?.length) throw new Error("move refused");
              
              updateActivity(activityId, { day_date: newDate, start_time: newStartTime, end_time: newEndTime });
              
              toast({ title: t('common.success'), description: t('planner.activityUpdated') });
            } catch (error) {
              console.error("Error moving activity:", error);
              toast({
                title: t('common.error'),
                description: t('planner.saveError'),
                variant: "destructive",
              });
            }
          }}
        />
      )}

      {viewMode === "list" && <>
        <div className="flex flex-wrap items-center gap-2">
          {eventDates.length > 0 && <select className="event-field flex-[1_1_11rem]" aria-label={t("planner.form.date")}
            value={selectedDate ?? ""} onChange={(e) => setSelectedDate(e.target.value)}>
            {eventDates.map(date => {
              const count = activities.filter(a => a.day_date === date).length;
              return <option key={date} value={date}>
                {format(parseISO(date), "PP", { locale: currentLocale })}{count ? ` (${count})` : ""}
              </option>;
            })}
          </select>}
          {canManage && <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="event-filter" aria-label={t("planner.addDate")}>
                <CalendarPlus size={18} aria-hidden /><span className="hidden sm:inline">{t("planner.addDate")}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto max-w-[95vw] overflow-auto p-0" align="start">
              <CalendarComponent mode="single" onSelect={handleAddDate} initialFocus locale={currentLocale}
                className="pointer-events-auto p-3" />
            </PopoverContent>
          </Popover>}
          <select className="event-field flex-[1_1_12rem]" aria-label={t("planner.categories.title")}
            value={selectedCategory} onChange={e => setSelectedCategory(e.target.value as ActivityCategory | "all")}>
            <option value="all">{t("planner.categories.all")}</option>
            {CATEGORY_KEYS.map(cat => {
              const count = allActivitiesForDate.filter(a => a.category === cat).length;
              return <option key={cat} value={cat}>{t(`planner.categories.${cat}`)} ({count})</option>;
            })}
          </select>
        </div>

        {!activitiesForDate.length && <div role="status" className="event-card space-y-3 p-4 text-center">
          <Calendar aria-hidden className="mx-auto size-6" />
          {selectedCategory !== "all" ? <>
            <p>{t("eventStudio.responses.noMatch")}</p>
            <button type="button" className="event-filter" onClick={() => setSelectedCategory("all")}>{t("eventStudio.responses.reset")}</button>
          </> : <>
            <p className="font-semibold">{t("planner.noActivities")}</p>
            <p className="text-sm text-muted-foreground">{t(canManage ? "planner.noActivitiesHint" : "nativeSchedule.noActivitiesGuest")}</p>
          </>}
        </div>}
        {activitiesForDate.map(activity => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            participants={participants}
            comments={comments[activity.id] || []}
            onEdit={() => {
              setEditingActivity(activity);
              setShowForm(true);
            }}
            onDelete={() => handleDeleteActivity(activity.id)}
            onAddComment={(content, participantId) =>
              handleAddComment(activity.id, content, participantId)
            }
            canManage={canManage}
          />
        ))}

        {total && <div className="event-card flex flex-wrap items-center justify-between gap-2 p-4">
          <span className="text-sm text-muted-foreground">{t("nativeSchedule.plannedTotal")}</span>
          <span className="font-semibold tabular-nums">{formatMoney(total.amount, total.currency, i18n.language)}</span>
        </div>}
      </>}

      {canManage && selectedDate && <ScheduleGames eventId={event.id} eventName={event.name} day={selectedDate}
        currency={event.currency || "EUR"} players={participants.filter(p => p.status !== "declined").length}
        activities={activities} onSaved={async day => {
          setSelectedDate(day);
          setSelectedCategory("all");
          await fetchActivities();
        }} />}

      {/* Activity Form Modal - key ensures form resets with new defaults */}
      <ActivityForm
        key={showForm ? `form-${selectedDate}-${prefillTime?.start || 'no-start'}-${prefillTime?.end || 'no-end'}-${editingActivity?.id || 'new'}` : 'closed'}
        open={canManage && showForm}
        onClose={() => {
          setShowForm(false);
          setEditingActivity(null);
          setPrefillTime(null);
        }}
        onSave={handleSaveActivity}
        activity={editingActivity}
        participants={participants}
        defaultDate={selectedDate || eventDates[0]}
        defaultStartTime={prefillTime?.start}
        defaultEndTime={prefillTime?.end}
      />
    </div>
  );
};
