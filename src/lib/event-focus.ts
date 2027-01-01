import type { EventData, Participant } from "@/hooks/useEvent";
import { liveActivity, localEventDay } from "@/lib/schedule-focus";
import { eventTime } from "@/lib/event-reminders";

export type GuestTarget = Participant["status"] | "all" | "invite";
export type EventStep = "invite" | "invited" | "answers" | "schedule" | "expenses" | "messages" | "form";
export type EventCommands = Partial<Record<EventStep, () => void>>;

type FocusEvent = Pick<EventData, "event_date" | "timezone" | "status" | "survey_deadline" | "is_form_locked">;

export function eventPhase(event: FocusEvent, now: number) {
  if (event.status === "cancelled" || event.status === "canceled") return "cancelled";
  if (event.status === "completed") return "past";
  const day = event.event_date?.slice(0, 10);
  if (!day) return "undated";
  const today = localEventDay(now, event.timezone);
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))
    || new Date(day).toISOString().slice(0, 10) !== day) return "unknown";
  return day < today ? "past" : day === today ? "today" : "future";
}

interface AgendaItem {
  id: string;
  dayDate: string;
  title: string;
  location: string | null;
  startTime: string | null;
  endTime: string | null;
}

/** Reuse the timeline's exact time and DST rules. A start without an end
 * is never presented as lasting until the following activity. */
export function eventAgenda(event: FocusEvent, now: number, items: AgendaItem[]) {
  if (eventPhase(event, now) !== "today") return null;
  const day = event.event_date!.slice(0, 10);
  const live = liveActivity(items.filter(item => item.dayDate === day), day, event.timezone, now);
  if (!live?.item.startTime) return null;
  const minutes = Math.ceil((eventTime(day, live.item.startTime, event.timezone) - now) / 60_000);
  return { ...live, minutesUntil: minutes > 0 && minutes <= 60 ? minutes : undefined };
}

/** Rank only the tools already available in the active dashboard. No progress
 * or invitations sent are inferred from the number of submitted forms. */
export function eventFocus(
  event: FocusEvent, now: number, commands: EventCommands,
  people: Pick<Participant, "status" | "role">[] | undefined, answers?: number,
): { step: EventStep; run: () => void; count?: number } | undefined {
  const phase = eventPhase(event, now);
  const action = (step: EventStep, count?: number) => {
    const run = commands[step];
    return run && { step, run, count };
  };
  if (phase === "cancelled") return;
  if (phase === "past") return action("expenses");
  if (phase === "today") return action("schedule");
  const guestList = people?.filter(p => p.role === "guest");
  const invited = people?.filter(p => p.status === "invited").length;
  const results = answers != null && answers > 0 ? action("answers", answers) : undefined;
  const deadline = event.survey_deadline ? Date.parse(event.survey_deadline) : NaN;
  if (results && (phase === "undated" || event.is_form_locked || deadline <= now)) return results;
  if (guestList?.length === 0 && commands.invite) return action("invite");
  if (invited && commands.invited) return action("invited", invited);
  if (results) return results;
  if (phase === "undated" && !event.is_form_locked && !(deadline <= now)) return action("form") ?? action("messages");
  return action("schedule") ?? action("messages");
}
