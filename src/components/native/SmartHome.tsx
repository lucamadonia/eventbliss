import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  Gamepad2,
  LogIn,
  Play,
  QrCode,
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
import { visibleGames } from "@/lib/app-switches";
import brandMark from "@/assets/eventbliss-splash-mark-v2.png";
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

const hero = "/images/party/game-night.webp";
const title = (id?: string | null) =>
  playableGames.find((game) => game.id === id);

// Shortcuts use the same public catalogue and game routes as the Play tab.
const starters = [
  "headup",
  "bomb",
  "pantomime",
  "category",
  "taboo",
  "this-or-that",
].flatMap((id) => {
  const game = title(id);
  return game?.tier === "free" ? [game] : [];
});

function HomeGames({ go }: { go: (path: string) => void }) {
  const { t } = useTranslation();
  const hidden = useHiddenGames();
  const games = visibleGames(starters, hidden).slice(0, 4);
  return (
    <section className="home-games" aria-label={t("native.home.playNow")}>
      <div className="home-games-heading">
        {games.length > 0 && <h2>{t("native.home.playNow")}</h2>}
        <button
          type="button"
          data-testid="home-catalog"
          onClick={() => go("/games")}
        >
          {t("smartHost.games")} <ChevronRight size={17} aria-hidden />
        </button>
      </div>
      <div className="home-picks">
        {games.map((game) => (
          <button
            type="button"
            key={game.id}
            data-testid={"home-game-" + game.id}
            onClick={() => go("/games/" + game.id)}
          >
            <img src={game.image} alt="" decoding="async" />
            <strong>{t(game.nameKey)}</strong>
            <small>
              <UsersRound size={15} aria-hidden />
              {t("tvLobby.playerRange", {
                min: game.minPlayers,
                max: game.maxPlayers,
              })}
            </small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function SmartHome({
  events = [],
  name,
  guest = false,
}: {
  events?: MyEvent[];
  name?: string;
  guest?: boolean;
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
    <section
      className="smart-home"
      data-testid="smart-home"
      data-view={party ? "party" : event ? "event" : "welcome"}
    >
      <div className="home-brand">
        <img src={brandMark} alt="" />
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
      <div className="home-starts">
        <button
          type="button"
          className="home-hero"
          data-art={picture === hero ? "game-night" : undefined}
          data-testid={
            party ? "home-resume" : event ? "home-event" : "home-play"
          }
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
                {event.participant_count > 0 &&
                  event.confirmed_count != null && (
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
            <span className="home-scan" aria-hidden>
              <QrCode />
            </span>
            <span>
              <strong>{t("smartHost.join")}</strong>
              <small>{t("smartHost.scan")}</small>
            </span>
            <ArrowRight size={21} aria-hidden />
          </button>
        )}
        <div className="home-actions">
          <button
            type="button"
            data-testid="home-create"
            onClick={() => go("/create")}
          >
            <strong>{t("smartHost.create")}</strong>
            <ArrowRight aria-hidden />
            <span className="home-art home-calendar" aria-hidden />
          </button>
          <button
            type="button"
            data-testid="home-ideas"
            onClick={() => go("/ideas")}
          >
            <strong>{t("smartHost.ideas")}</strong>
            <ArrowRight aria-hidden />
            <span className="home-art home-inspiration" aria-hidden />
          </button>
        </div>
      </div>
      {!party && !event && <HomeGames go={go} />}
      <div className="home-links">
        {(party || event) && (
          <button
            type="button"
            data-testid="home-catalog"
            onClick={() => go("/games")}
          >
            {t("smartHost.games")} <ChevronRight size={16} />
          </button>
        )}
        <button type="button" onClick={() => go("/join")}>
          <CalendarCheck size={18} aria-hidden />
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
        {guest && (
          <button
            type="button"
            className="home-sign-in"
            onClick={() => go("/auth")}
          >
            <LogIn size={17} aria-hidden />
            <strong>{t("auth.login")}</strong>
          </button>
        )}
      </div>
    </section>
  );
}
