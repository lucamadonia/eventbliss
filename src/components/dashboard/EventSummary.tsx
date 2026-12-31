import { ArrowRight, CalendarDays, Clock, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { eventHeroImage, eventTypeMeta } from "@/lib/event-visuals";
import type { EventData, Participant } from "@/hooks/useEvent";
import type { eventAgenda, eventFocus, EventStep, GuestTarget } from "@/lib/event-focus";
import { EventAction, EventMetricLinks } from "./EventSurface";

const stepLabels: Record<EventStep, string> = {
  invite: "nativeDashboard.quickActions.inviteGuests",
  invited: "eventStudio.smart.showInvited",
  answers: "eventStudio.responses.view",
  schedule: "eventStudio.smart.openSchedule",
  expenses: "eventStudio.smart.reviewExpenses",
  form: "eventStudio.smart.openForm",
  messages: "eventStudio.smart.openMessages",
};

interface EventSummaryProps {
  event: EventData;
  participants?: Participant[];
  responseCount?: number;
  onGuests?: (target: Exclude<GuestTarget, "invite">) => void;
  onResponses?: () => void;
  focus?: ReturnType<typeof eventFocus>;
  live?: ReturnType<typeof eventAgenda>;
}

export function EventSummary({ event, participants, responseCount, onGuests, onResponses, focus, live }: EventSummaryProps) {
  const { t, i18n } = useTranslation();
  const day = event.event_date?.slice(0, 10);
  const number = (value?: number) => value == null ? "—" : value.toLocaleString(i18n.language);
  const date = day && Number.isFinite(Date.parse(day))
    ? <time dateTime={day}>{new Date(day + "T12:00:00Z").toLocaleDateString(i18n.language, {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    })}</time> : t("nativeDashboard.noDate");
  const guestMetric = (target: "all" | "confirmed" | "maybe", label: string) => ({
    label,
    value: number(target === "all" ? participants?.length : participants?.filter(p => p.status === target).length),
    open: participants && onGuests ? () => onGuests(target) : undefined,
  });
  const metrics = [
    guestMetric("all", t("nativeDashboard.participants")),
    guestMetric("confirmed", t("nativeDashboard.confirmed")),
    responseCount == null || focus?.step === "answers"
      ? guestMetric("maybe", t("nativeDashboard.maybe"))
      : { label: t("nativeDashboard.tabs.responses"), value: number(responseCount), open: onResponses },
  ];

  return <section className="event-surface event-brief">
    <img key={event.event_type} src={eventHeroImage(event.event_type)} alt="" className="event-brief-photo"
      onError={e => { e.currentTarget.hidden = true; }} />
    <div className="event-brief-copy">
      <div className="flex flex-wrap items-center gap-2 text-sm text-white/85">
        <span className="event-label"><CalendarDays size={16} aria-hidden />{t(eventTypeMeta(event.event_type).labelKey)}</span>
        {live ? date : t(`dashboard.overview.statuses.${event.status}`, { defaultValue: event.status })}
      </div>
      {live ? <div>
        <div className="event-accent mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
          <span className="inline-flex items-center gap-1">
            <Clock size={16} aria-hidden />{live.minutesUntil
              ? new Intl.RelativeTimeFormat(i18n.language, { style: "short" }).format(live.minutesUntil, "minute")
              : t(`eventStudio.responses.${live.state}`)}
          </span>
          <bdi className="tabular-nums" dir="ltr">{live.item.startTime}{live.item.endTime && ` – ${live.item.endTime}`}</bdi>
        </div>
        <h2 className="event-title"><bdi>{live.item.title}</bdi></h2>
        {live.item.location && <p className="mt-2 flex items-center gap-2 text-sm"><MapPin size={16} aria-hidden /><bdi>{live.item.location}</bdi></p>}
      </div> : <div>
        <h2 className="event-title">{date}</h2>
        {event.honoree_name && <p className="mt-1 text-sm text-white/85">{t("native.events.forHonoree", { name: event.honoree_name })}</p>}
      </div>}
      <EventMetricLinks items={metrics} />
      {focus && <EventAction onClick={focus.run}>
        <span>{t(stepLabels[focus.step])}</span>
        {focus.count != null && <span className="rounded-full bg-black/10 px-2 tabular-nums">{number(focus.count)}</span>}
        <ArrowRight size={18} aria-hidden className="rtl:rotate-180" />
      </EventAction>}
    </div>
  </section>;
}
