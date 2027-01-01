import { useId } from "react";
import { ArrowRight, ChevronRight, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MyEvent } from "@/hooks/useMyEvents";
import { eventHeroImage } from "@/lib/event-visuals";
import { upcomingEvents } from "./smart-home";
import "./home-event-tickets.css";

const alternatives = new Map(Object.entries({
  bachelor: ["other", "trip", "fireworks", "garden"],
  bachelorette: ["other", "trip", "garden", "fireworks"],
  birthday: ["balloons", "gift", "garden", "fireworks"],
  trip: ["garden", "fireworks", "other", "balloons"],
  wedding: ["garden", "anniversary", "fireworks", "gift"],
  family: ["garden", "balloons", "gift", "fireworks"],
  corporate: ["garden", "fireworks", "other", "gift"],
  anniversary: ["garden", "gift", "fireworks", "balloons"],
  babyshower: ["balloons", "gift", "garden", "fireworks"],
  graduation: ["fireworks", "other", "gift", "balloons"],
  other: ["fireworks", "garden", "balloons", "gift"],
}));

// Reserve each occasion's main illustration before assigning the repeats.
function ticketCovers(events: MyEvent[]) {
  const types = events.map(({ event_type }) => alternatives.has(event_type) ? event_type : "other");
  const used = new Set(types);
  return types.map((type, index) => {
    const cover = types.indexOf(type) === index
      ? type
      : alternatives.get(type)?.find(name => !used.has(name)) ?? type;
    used.add(cover);
    return cover;
  });
}

function TicketDate({ date, language }: { date: string; language: string }) {
  const key = date.slice(0, 10);
  const day = new Date(key + "T12:00:00");
  if (Number.isNaN(day.getTime())) return null;
  return (
    <time className="home-ticket-date" dateTime={key}>
      <span className="sr-only">{day.toLocaleDateString(language, { dateStyle: "long" })}</span>
      <b aria-hidden>{day.toLocaleDateString(language, { day: "numeric" })}</b>
      <span aria-hidden>{day.toLocaleDateString(language, { month: "short" })}</span>
    </time>
  );
}

interface Props {
  events: MyEvent[];
  loading: boolean;
  onOpen: (path: string) => void;
}

export function HomeEventTickets({ events, loading, onOpen }: Props) {
  const { t, i18n } = useTranslation();
  const heading = useId();
  if (!events.length && !loading) return null;
  const upcoming = upcomingEvents(events, new Date()).map(item => item.event);
  const tickets = [...new Set([...upcoming, ...events])].slice(0, 5);
  const covers = ticketCovers(tickets);

  return (
    <section className="home-events" aria-labelledby={heading} aria-busy={loading}>
      <div className="home-games-heading">
        <h2 id={heading}>{t("native.home.yourEvents")}</h2>
        {events.length > 0 && (
          <button type="button" onClick={() => onOpen("/my-events")}>
            {t("native.home.allEvents")}
            <ChevronRight className="rtl:rotate-180" size={18} aria-hidden />
          </button>
        )}
      </div>
      <div className="home-ticket-list">
        {loading && !events.length && [1, 2, 3].map(key => (
          <span key={key} className="home-ticket-placeholder native-skeleton" aria-hidden />
        ))}
        {tickets.map((event, index) => (
          <button
            key={event.id}
            type="button"
            className="home-ticket"
            onClick={() => onOpen(`/e/${event.slug}/dashboard`)}
          >
            <span className="home-ticket-photo" data-cover={covers[index]}>
              <img key={covers[index]} src={`/images/event-tickets/${covers[index]}.webp`} alt="" loading="lazy"
                onError={({ currentTarget: image }) => {
                  const fallback = eventHeroImage(event.event_type);
                  if (image.getAttribute("src") === fallback) image.hidden = true;
                  else image.src = fallback;
                }} />
              {event.event_date && <TicketDate date={event.event_date} language={i18n.language} />}
            </span>
            <span className="home-ticket-info">
              <strong><bdi>{event.name}</bdi></strong>
              {event.honoree_name && <span>{t("native.events.forHonoree", { name: event.honoree_name })}</span>}
            </span>
            <span className="home-ticket-seam" aria-hidden />
            <span className="home-ticket-foot">
              {event.confirmed_count != null && (
                <span>
                  <Users size={17} strokeWidth={1.7} aria-hidden />
                  {event.participant_count} {t("native.home.participants")}
                </span>
              )}
              <ArrowRight className="rtl:rotate-180" size={18} aria-hidden />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
