import { eventTime } from "./event-reminders";

/** A day in the event's timezone. Unknown timezones have no "live" markers. */
export function localEventDay(now: number, timezone?: string | null): string | null {
  if (!timezone) return null;
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    }).format(now);
  } catch {
    return null;
  }
}

interface ScheduleTime {
  id: string;
  startTime: string | null;
  endTime: string | null;
}

// A start without an end is a point in time. Don't claim a meeting is still
// running until the next entry or guess the duration of unplanned breaks.
export function liveActivity<T extends ScheduleTime>(
  rows: T[], day: string | null, timezone: string | null | undefined, now: number,
): { item: T; state: "now" | "next" } | null {
  if (!day || !timezone || localEventDay(now, timezone) !== day) return null;
  let next: T | undefined;
  let earliest = Infinity;
  for (const row of rows) {
    if (!row.startTime) continue;
    const start = eventTime(day, row.startTime, timezone);
    const end = row.endTime ? eventTime(day, row.endTime, timezone) : start + 60_000;
    if (start <= now && now < end) return { item: row, state: "now" };
    if (now < start && start < earliest) {
      next = row;
      earliest = start;
    }
  }
  return next ? { item: next, state: "next" } : null;
}
