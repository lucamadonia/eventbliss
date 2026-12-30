import type { LocalNotificationSchema, PendingLocalNotificationSchema } from '@capacitor/local-notifications';
import { minuteOfDay } from './schedule-games';

export interface ReminderEvent {
  id: string;
  slug: string;
  name: string;
  event_date: string | null;
  timezone?: string | null;
  status: string;
  declined?: boolean;
  archived_at?: string | null;
  deleted_at?: string | null;
}
export interface ReminderActivity {
  event_id: string;
  day_date: string;
  start_time: string | null;
  title: string;
}

export const reminderEligible = (event: ReminderEvent) =>
  !event.deleted_at && !event.archived_at && !event.declined &&
  !['completed', 'cancelled', 'canceled', 'archived', 'deleted'].includes(event.status);

const clocks = new Map<string, Intl.DateTimeFormat>();
function clock(zone: string) {
  let formatter = clocks.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    clocks.set(zone, formatter);
  }
  return formatter;
}

// Convert an event's wall time, independent of the phone's current timezone.
// A missing spring-forward time rolls forward, a repeated hour fires only once.
export function eventTime(day: string, time: string, zone?: string | null) {
  if (minuteOfDay(time) == null) return NaN;
  const wall = Date.parse(day + 'T' + time.slice(0, 5) + ':00Z');
  if (!Number.isFinite(wall)) return NaN;
  let fmt: Intl.DateTimeFormat;
  try { fmt = clock(zone || 'Europe/Berlin'); } catch { fmt = clock('Europe/Berlin'); }
  const offset = (stamp: number) => {
    const parts = Object.fromEntries(fmt.formatToParts(stamp).map(({type,value}) => [type,value]));
    return Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute) - stamp;
  };
  const before = wall - offset(wall - 86400000);
  if (before + offset(before) === wall) return before;
  const after = wall - offset(wall + 86400000);
  return after + offset(after) === wall ? after : before;
}

export const REMINDER_KIND = 'eventbliss-agenda-v1';
export const REMINDER_LIMIT = 56;
const FIRST_ID = 1613000000;

export function planReminders(events: ReminderEvent[], activities: ReminderActivity[], now: number, todayLabel: string) {
  const planned: { at: number; slug: string; title: string; body: string; day: string }[] = [];
  for (const event of events.filter(reminderEligible)) {
    const slots = new Map<number, { day: string; titles: Set<string> }>();
    for (const a of activities) {
      if (a.event_id !== event.id || !a.start_time) continue;
      const at = eventTime(a.day_date, a.start_time, event.timezone);
      if (!Number.isFinite(at)) continue;
      const slot = slots.get(at) ?? { day: a.day_date, titles: new Set<string>() };
      slot.titles.add(a.title);
      slots.set(at, slot);
    }
    const add = (at: number, body: string, day: string) => {
      if (at > now) planned.push({ at, slug: event.slug, title: event.name, body, day });
    };
    const day = event.event_date?.slice(0,10);
    if (day) {
      const morning = eventTime(day, '09:00', event.timezone);
      // An earlier start already announces the event, even if the app opens later.
      if (![...slots].some(([at,slot]) => slot.day === day && at <= morning)) add(morning, todayLabel, day);
    }
    for (const [at,slot] of slots) add(at, [...slot.titles].join(' · '), slot.day);
  }
  return planned.sort((a,b) => a.at - b.at || a.slug.localeCompare(b.slug));
}

export function reminderChanges(plans: ReturnType<typeof planReminders>, pending: PendingLocalNotificationSchema[]) {
  // Leave room for non-agenda notifications, including the game timer.
  const ours = pending.filter(n => n.extra?.kind === REMINDER_KIND || (n.id >= FIRST_ID && n.id < FIRST_ID + REMINDER_LIMIT));
  const limit = Math.max(0, Math.min(REMINDER_LIMIT, 64 - (pending.length - ours.length)));
  const desired = plans.slice(0, limit).map(({at, slug, day, title, body}, index): LocalNotificationSchema => ({
    id: FIRST_ID + index, title, body,
    schedule: { at: new Date(at), allowWhileIdle: true },
    extra: { kind: REMINDER_KIND, slug, day, at },
  }));
  const keep = new Set(desired.filter(n=>ours.some(p=>p.id === n.id && n.title === p.title &&
    n.body === p.body && n.extra.slug === p.extra?.slug && n.extra.day === p.extra?.day &&
    n.extra.at === p.extra?.at && p.extra?.kind === REMINDER_KIND)).map(n=>n.id));
  return {
    cancel: ours.filter(n=>!keep.has(n.id)).map(({id})=>({id})),
    schedule: desired.filter(n=>!keep.has(n.id)),
    count: desired.length,
  };
}
