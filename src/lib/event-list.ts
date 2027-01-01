import type { Participant } from "@/hooks/useEvent";
import type { MyEvent } from "@/hooks/useMyEvents";

export function filterGuests(people: Participant[], query: string) {
  const match = query.trim().toLowerCase();
  return match ? people.filter(p => p.name.toLowerCase().includes(match) || p.email?.toLowerCase().includes(match)) : people;
}

/** Date-only event values refer to the venue calendar, not UTC midnight. */
export function calendarDay(now: Date, zone?: string | null) {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: zone || undefined });
  } catch {
    formatter = new Intl.DateTimeFormat("sv-SE");
  }
  return formatter.format(now);
}

export function eventGroups(events: MyEvent[], archived: boolean, query: string, now: Date) {
  const term = query.trim().toLowerCase();
  const matches = events.filter(e => e.name.toLowerCase().includes(term));
  const upcoming: MyEvent[] = [], undated: MyEvent[] = [], past: MyEvent[] = [];
  if (!archived) {
    for (const event of matches) {
      if (!event.event_date) undated.push(event);
      else if (event.event_date.slice(0, 10) < calendarDay(now, event.timezone)) past.push(event);
      else upcoming.push(event);
    }
    upcoming.sort((a,b) => a.event_date!.localeCompare(b.event_date!));
    past.sort((a,b) => b.event_date!.localeCompare(a.event_date!));
  }
  const next = !term && !archived ? upcoming.find(e => !["completed","cancelled","canceled"].includes(e.status)) : undefined;
  return { next, matches, upcoming: upcoming.filter(e => e.id !== next?.id), undated, past };
}
