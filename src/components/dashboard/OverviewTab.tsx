import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useEventClock } from "@/hooks/useEventClock";
import { useWebSchedule } from "@/hooks/useWebSchedule";
import { hhmm } from "@/lib/schedule-utils";
import { eventAgenda, eventFocus, eventPhase, type EventCommands, type GuestTarget } from "@/lib/event-focus";
import { Wallet, MessageSquare, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EventGameCard } from "./EventGameCard";
import { EventSummary } from "./EventSummary";
import type { EventData, Participant } from "@/hooks/useEvent";

interface OverviewTabProps {
  canHost?: boolean;
  member: boolean;
  onToday: () => void;
  event: EventData;
  participants?: Participant[];
  responseCount?: number;
  slug: string;
  allowedTabs: string[];
  onTabChange: (tab: string) => void;
}

export function OverviewTab({ event, participants, responseCount, slug, onTabChange, canHost, allowedTabs, member, onToday }: OverviewTabProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  type GuestFilter = Exclude<GuestTarget, "invite">;
  const [filter, setFilter] = useState<GuestFilter>("all");
  const listTitle = useRef<HTMLHeadingElement>(null);
  const [jump, setJump] = useState(false);
  const now = useEventClock();
  const today = eventPhase(event, now) === "today";
  const showAgenda = member && today && allowedTabs.includes("planner");
  const { query: { data } } = useWebSchedule(event.id, !!canHost, showAgenda);
  const live = useMemo(() => showAgenda && data ? eventAgenda(event, now, data.activities.map(item => ({
    id: item.id, dayDate: item.day_date, title: item.title, location: item.location,
    startTime: hhmm(item.start_time), endTime: hhmm(item.end_time),
  }))) : null, [showAgenda, data, event, now]);
  const showGuests = (status: GuestFilter) => {
    setFilter(status);
    setJump(true);
  };
  useLayoutEffect(() => {
    const title = listTitle.current;
    const panel = title?.closest(".event-panel");
    if (!jump || !panel || !title) return;
    title.focus({ preventScroll: true });
    panel.scrollTop += title.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16;
    setJump(false);
  }, [jump]);
  const filtered = filter === "all" ? participants : participants?.filter(p => p.status === filter);
  const commands: EventCommands = {};
  if (allowedTabs.includes("planner")) commands.schedule = today ? onToday : () => onTabChange("planner");
  if (allowedTabs.includes("messages")) commands.messages = () => onTabChange("messages");
  if (allowedTabs.includes("formbuilder")) commands.form = () => onTabChange("formbuilder");
  if (allowedTabs.includes("responses")) commands.answers = () => onTabChange("responses");
  if (allowedTabs.includes("expenses")) commands.expenses = () => onTabChange("expenses");
  if (canHost && participants) commands.invited = () => showGuests("invited");
  const focus = eventFocus(event, now, commands, participants, responseCount);
  const actions = [
    { id: "expenses", icon: Wallet, open: () => navigate(`/e/${slug}/expenses`) },
    { id: "messages", icon: MessageSquare, open: () => onTabChange("messages") },
    { id: "ai", icon: Sparkles, open: () => onTabChange("ai") },
  ];

  return <div className="space-y-4">
    <EventSummary event={event} participants={participants} responseCount={responseCount}
      onGuests={showGuests} onResponses={commands.answers} focus={focus} live={live} />
    <div className="grid gap-2 sm:grid-cols-3">
      {actions.filter(action => allowedTabs.includes(action.id) && !(focus?.step === "messages" && action.id === "messages")).map(({id, icon: Icon, open}) =>
        <button type="button" className="event-card flex min-h-12 items-center gap-3 p-4 text-start hover:bg-muted" key={id} onClick={open}>
          <Icon aria-hidden size={20} />
          <span>
            <strong className="block font-semibold">{t(`dashboard.overview.quickActions.${id}`)}</strong>
            <span className="text-sm text-muted-foreground">{t(`dashboard.overview.quickActions.${id}Desc`)}</span>
          </span>
        </button>)}
    </div>
    {canHost && <EventGameCard key={event.id} event={event} />}
    <section className="event-card p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 ref={listTitle} tabIndex={-1} className="text-lg font-semibold">{t("dashboard.overview.participants")}
          {filter !== "all" && <> · {t(`nativeGuests.status.${filter}`)}</>}
        </h3>
        {filter !== "all" && <button className="event-filter" type="button" onClick={() => showGuests("all")}>
          {t("eventStudio.smart.reset")}
        </button>}
      </div>
      {!participants && <p role="status">{t("eventStudio.unavailable")}</p>}
      {participants?.length === 0 && <p>{t("dashboard.overview.noParticipants")}</p>}
      {!!participants?.length && !filtered?.length && <p>{t("nativeGuests.noResults")}</p>}
      <ul className="grid gap-x-6 md:grid-cols-2">
        {filtered?.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-semibold">{p.name.charAt(0).toUpperCase()}</span>
            <div className="min-w-0">
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm text-muted-foreground">{t(`dashboard.team.roles.${p.role}`)}</p>
            </div>
          </div>
          <span className="event-status bg-muted">{t(`nativeGuests.status.${p.status}`)}</span>
        </li>)}
      </ul>
    </section>
  </div>;
}
