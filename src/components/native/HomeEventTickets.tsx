import { useId } from "react";
import { ArrowRight, ChevronRight, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MyEvent } from "@/hooks/useMyEvents";
import { eventHeroImage } from "@/lib/event-visuals";
import { upcomingEvents } from "./smart-home";
import "./home-event-tickets.css";

const photos = new Map(Object.entries({
  bachelor: ["jga-classic", "beach-vibes", "night-out", "vegas-neon"],
  bachelorette: ["ladies-night", "garden-party", "night-out", "sunset-glow"],
  birthday: ["birthday-fun", "garden-party", "night-out"],
  trip: ["beach-vibes", "ski-snow", "tropical-paradise", "sunset-glow"],
  wedding: ["wedding-elegant", "garden-party", "sunset-glow"],
  family: ["garden-party", "birthday-fun", "beach-vibes"],
  corporate: ["garden-party", "night-out"],
  anniversary: ["sunset-glow", "wedding-elegant"],
  babyshower: ["birthday-fun", "garden-party"],
  graduation: ["night-out", "garden-party"],
  other: ["garden-party", "night-out", "beach-vibes", "sunset-glow"],
}));

// Repeated occasions share an image pool. Give neighbouring tickets different covers.
function ticketCovers(events: MyEvent[]) {
  const used = new Set<string>();
  return events.map(({ event_type: type }) => {
    const hero = eventHeroImage(type);
    const alternatives = (photos.get(type) ?? photos.get("other") ?? []).map(
      name => `/images/form-templates/${name}.webp`,
    );
    const choices = hero === eventHeroImage("other") && type !== "other"
      ? [...alternatives, hero]
      : [hero, ...alternatives];
    const cover = choices.find(src => !used.has(src)) ?? hero;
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
            <span className="home-ticket-photo">
              <img key={covers[index]} src={covers[index]} alt="" loading="lazy"
                onError={e => { e.currentTarget.hidden = true; }} />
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
