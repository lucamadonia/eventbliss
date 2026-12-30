import type { PartySession } from "@/games/party/session-schema";
import type { MyEvent } from "@/hooks/useMyEvents";
import { nextFittingIndex } from "./party/setlist";

export function dayKey(now: Date) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function upcomingEvents(events: MyEvent[], now: Date) {
  // event_date is a calendar date, not midnight UTC in the viewer's time zone.
  const today = Date.parse(dayKey(now));
  return events
    .flatMap((event) => {
      if (
        event.deleted_at ||
        event.archived_at ||
        event.declined ||
        !event.event_date ||
        ["cancelled", "canceled", "completed"].includes(event.status)
      )
        return [];
      const key = event.event_date.slice(0, 10);
      const days = (Date.parse(key) - today) / 86400000;
      return Number.isInteger(days) && days >= 0 ? [{ event, days }] : [];
    })
    .sort(
      (a, b) =>
        a.days - b.days ||
        Number(!!b.event.is_organizer) - Number(!!a.event.is_organizer)
    );
}

export interface HomeActivity {
  title: string;
  start_time: string | null;
  end_time: string | null;
}

export function nextBreak(items: HomeActivity[], now: Date) {
  let nearest: { title: string; minutes: number } | undefined;
  const time = (value: string) => new Date(dayKey(now) + "T" + value).getTime();
  for (const item of items) {
    if (!item.start_time) continue;
    const start = time(item.start_time);
    if (
      start <= now.getTime() &&
      (!item.end_time || time(item.end_time) < start || time(item.end_time) > now.getTime())
    )
      return;
    const minutes = Math.floor((start - now.getTime()) / 60000);
    if (minutes > 0 && (!nearest || minutes < nearest.minutes))
      nearest = { title: item.title, minutes };
    if (start > now.getTime() && minutes === 0) return;
  }
  return nearest;
}

export function homeParty(session: PartySession | null) {
  if (!session?.isActive) return;
  const online = session.playMode === "controllers";
  if (
    !online &&
    !session.playlistActive &&
    !session.currentGameId &&
    session.players.length < 2
  )
    return;
  const start =
    session.playlistIndex +
    Number(
      !!session.currentGameId &&
        session.playlist[session.playlistIndex] === session.currentGameId
    );
  const next = online
    ? start
    : nextFittingIndex(session.playlist, start, session.players.length);
  return {
    count: session.players.length,
    current: session.currentGameId,
    next: session.playlistActive ? session.playlist[next] : undefined,
    path: online ? "/party/controllers" : "/party",
  };
}
