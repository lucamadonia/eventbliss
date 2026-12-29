import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  CalendarPlus,
  ChevronRight,
  Gamepad2,
  Lightbulb,
  Play,
  QrCode,
  Sparkles,
  Tv,
  UsersRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { MyEvent } from "@/hooks/useMyEvents";
import { useHaptics } from "@/hooks/useHaptics";
import { usePremium } from "@/hooks/usePremium";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import { usePartySession } from "@/hooks/usePartySession";
import { useTVContext } from "@/contexts/TVBroadcastContext";
import { playableGames } from "@/lib/playable-games";
import {
  dayKey,
  homeParty,
  nextBreak,
  upcomingEvents,
  type HomeActivity,
} from "./smart-home";
import { FloatingActionButton } from "./FloatingActionButton";
import { smartPlan } from "./party/smart-plan";
import "./smart-home.css";

function useHomeClock() {
  const [now, setNow] = useState(() => new Date());
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== "/") return;
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [pathname]);
  return now;
}

function SchedulePick({ event, now }: { event: MyEvent; now: Date }) {
  const day = dayKey(now);
  const { pathname } = useLocation();
  const { data } = useQuery({
    queryKey: ["home-schedule", event.id, day],
    enabled: pathname === "/",
    refetchInterval: pathname === "/" ? 30000 : false,
    queryFn: async () => {
      const result = await supabase
        .from("schedule_activities")
        .select("title,start_time,end_time")
        .eq("event_id", event.id)
        .eq("day_date", day);
      if (result.error) throw result.error;
      return result.data;
    },
  });
  return data ? (
    <BreakPick
      now={now}
      activities={data}
      people={event.confirmed_count ?? 0}
    />
  ) : null;
}

export function BreakPick({
  now,
  activities,
  people,
}: {
  now: Date;
  activities: HomeActivity[];
  people: number;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isPremium, loading } = usePremium();
  const hidden = useHiddenGames();
  const gap = nextBreak(activities, now);
  if (!gap || gap.minutes > 90 || people < 2 || people > 12 || loading)
    return null;
  const [game] = smartPlan({
    people,
    minutes: gap.minutes,
    mood: "surprise",
    premium: isPremium,
    hidden,
  }).games;
  if (!game) return null;
  return (
    <button
      type="button"
      className="home-gap"
      data-testid="home-break"
      onClick={() =>
        navigate("/party?smart=1&size=" + people + "&minutes=" + gap.minutes)
      }
    >
      <img alt="" src={game.image} />
      <span>
        <small>
          {t("smartHost.gap", { n: gap.minutes, title: gap.title })}
        </small>
        <strong>
          {t(game.nameKey)} · ≈ {Math.ceil(game.minutes)} min
        </strong>
        <small>{t("smartHost.checkCount", { n: people })}</small>
      </span>
      <ChevronRight aria-hidden />
    </button>
  );
}

const hero = "/images/games/party-hero-gpt-v2.webp";
const title = (id?: string | null) =>
  playableGames.find((game) => game.id === id);

export function SmartHome({
  events = [],
  name,
}: {
  events?: MyEvent[];
  name?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const { session } = usePartySession();
  const tv = useTVContext();
  const now = useHomeClock();
  const party = homeParty(session);
  const upcoming = upcomingEvents(events, now)[0];
  const event = !party && upcoming?.event;
  const current = title(party?.current);
  const next = title(party?.next);
  const go = (path: string) => {
    haptics.light();
    navigate(path);
  };
  const planner = "/party?smart=1";
  const picture = event
    ? "/images/event-heroes/" +
      (["birthday", "bachelor", "bachelorette", "trip"].includes(
        event.event_type
      )
        ? event.event_type
        : "other") +
      ".webp"
    : current?.image || next?.image || hero;
  return (
    <section className="smart-home" data-testid="smart-home">
      <div className="home-brand">
        <Sparkles size={17} aria-hidden />
        EventBliss
        <button
          type="button"
          data-testid="home-tour"
          onClick={() => go("/tour")}
        >
          {t("smartHost.tour")}
          <ChevronRight size={15} />
        </button>
        <FloatingActionButton inline />
      </div>
      {name && (
        <p className="home-hello">{t("native.home.greeting", { name })}</p>
      )}
      <h1>
        {party ? (
          t("smartHost.partyTitle")
        ) : event ? (
          t("smartHost.eventTitle")
        ) : (
          <>
            {t("smartHost.question")} <em>{t("smartHost.today")}</em>
          </>
        )}
      </h1>
      <button
        type="button"
        className="home-hero"
        data-testid={party ? "home-resume" : event ? "home-event" : "home-play"}
        onClick={() =>
          go(
            party
              ? party.path
              : event
              ? "/e/" + event.slug + "/dashboard"
              : planner
          )
        }
      >
        <img alt="" src={picture} />
        <span className="home-hero-copy">
          {party ? (
            <>
              <small>
                <UsersRound size={15} />
                {t("smartHost.playing", { n: party.count })}
                {tv?.hasViewer && (
                  <>
                    <Tv size={15} />
                    {t("smartHost.tv")}
                  </>
                )}
              </small>
              <strong>
                {current
                  ? t(current.nameKey)
                  : next
                  ? t(next.nameKey)
                  : t("smartHost.lobby")}
              </strong>
              {current && next && (
                <span>{t("smartHost.next", { game: t(next.nameKey) })}</span>
              )}
              {!current && next && <span>{t("smartHost.upNext")}</span>}
              <b>
                <Play size={15} fill="currentColor" />
                {t("smartHost.resume")}
              </b>
            </>
          ) : event ? (
            <>
              <small>
                {upcoming.days === 0
                  ? t("smartHost.now")
                  : upcoming.days === 1
                  ? t("smartHost.tomorrow")
                  : t("smartHost.days", { n: upcoming.days })}
              </small>
              <strong>{event.name}</strong>
              {event.participant_count > 0 && event.confirmed_count != null && (
                <>
                  <span>
                    {t("smartHost.rsvp", {
                      yes: event.confirmed_count,
                      n: event.participant_count,
                    })}
                  </span>
                  <progress
                    value={event.confirmed_count}
                    max={event.participant_count}
                    aria-label={t("smartHost.confirmed")}
                  />
                </>
              )}
              <b>
                {t("smartHost.openEvent")}
                <ArrowRight size={16} />
              </b>
            </>
          ) : (
            <>
              <small>
                <Gamepad2 size={18} />
                Smart Party
              </small>
              <strong>{t("smartHost.play")}</strong>
              <span>{t("smartHost.three")}</span>
              <b>
                {t("smartHost.plan")}
                <ArrowRight size={17} />
              </b>
            </>
          )}
        </span>
      </button>
      {event && upcoming.days === 0 && event.is_organizer && (
        <SchedulePick event={event} now={now} />
      )}
      {event && (
        <button
          className="home-row home-start"
          type="button"
          data-testid="home-play"
          onClick={() => go(planner)}
        >
          <Gamepad2 />
          <strong>{t("smartHost.play")}</strong>
          <ChevronRight size={19} />
        </button>
      )}
      {!party && (
        <button
          type="button"
          className="home-row home-join"
          data-testid="home-join"
          onClick={() => go("/scan-qr")}
        >
          <QrCode size={28} />
          <span>
            <strong>{t("smartHost.join")}</strong>
            <small>{t("smartHost.scan")}</small>
          </span>
          <ArrowRight size={21} />
        </button>
      )}
      <div className="home-actions">
        <button
          type="button"
          data-testid="home-create"
          onClick={() => go("/create")}
        >
          <CalendarPlus />
          <strong>{t("smartHost.create")}</strong>
        </button>
        <button
          type="button"
          data-testid="home-ideas"
          onClick={() => go("/ideas")}
        >
          <Lightbulb />
          <strong>{t("smartHost.ideas")}</strong>
        </button>
      </div>
      <div className="home-links">
        <button
          type="button"
          data-testid="home-catalog"
          onClick={() => go("/games")}
        >
          {t("smartHost.games")} <ChevronRight size={16} />
        </button>
        <button type="button" onClick={() => go("/join")}>
          {t("native.home.joinEvent")} <ChevronRight size={16} />
        </button>
        {party && (
          <button
            type="button"
            data-testid="home-join"
            onClick={() => go("/scan-qr")}
          >
            <QrCode size={18} />
            {t("smartHost.join")}
          </button>
        )}
      </div>
    </section>
  );
}
