import { describe, expect, it, vi } from "vitest";
import { eventAgenda, eventFocus, eventPhase, type EventCommands } from "@/lib/event-focus";

const event = {
  status: "planning", timezone: "Europe/Zurich", event_date: "2027-07-14",
  is_form_locked: false, survey_deadline: null,
};
const host = { role: "organizer", status: "confirmed" } as const;
const guest = { role: "guest", status: "invited" } as const;
const before = Date.parse("2027-07-13T21:59Z");
const today = Date.parse("2027-07-13T22:00Z");
const after = Date.parse("2027-07-14T22:00Z");
const actions: EventCommands = {
  invite: vi.fn(), invited: vi.fn(), answers: vi.fn(), form: vi.fn(),
  expenses: vi.fn(), schedule: vi.fn(), messages: vi.fn(),
};

describe("event overview", () => {
  it("uses the venue's calendar, including midnight and unknown zones", () => {
    expect(eventPhase(event, before)).toBe("future");
    expect(eventPhase(event, today)).toBe("today");
    expect(eventPhase({ ...event, timezone: "America/New_York" }, today)).toBe("future");
    expect(eventPhase(event, after)).toBe("past");
    expect(eventPhase({ ...event, timezone: "not-a-zone" }, today)).toBe("unknown");
    expect(eventPhase({ ...event, event_date: "2027-02-31" }, today)).toBe("unknown");
  });

  it("only invites when guest data is known, including an organiser-only list", () => {
    expect(eventFocus(event, before, actions, undefined)?.step).toBe("schedule");
    expect(eventFocus(event, before, actions, [])?.step).toBe("invite");
    expect(eventFocus(event, before, actions, [host])?.step).toBe("invite");
  });

  it("counts the actual invited filter independently of submitted forms", () => {
    const invited = vi.fn();
    const focus = eventFocus(event, before, { ...actions, invited }, [host, guest, guest], 9);
    expect(focus).toMatchObject({ step: "invited", count: 2 });
    expect(invited).not.toHaveBeenCalled();
    focus?.run();
    expect(invited).toHaveBeenCalledOnce();
  });

  it("prioritises available responses when deciding on a date or closing the form", () => {
    for (const change of [{ is_form_locked: true }, { survey_deadline: "2027-07-12T10:00Z" }, { event_date: null }]) {
      expect(eventFocus({ ...event, ...change }, before, actions, [guest], 3)).toMatchObject({ step: "answers", count: 3 });
    }
    expect(eventFocus({ ...event, event_date: null }, before, actions, [host, { ...guest, status: "maybe" }], 0)?.step).toBe("form");
  });

  it("never revives a disabled command and never presents cancelled events as live", () => {
    expect(eventFocus(event, before, {}, [guest], 4)).toBeUndefined();
    expect(eventFocus(event, before, { schedule: actions.schedule }, [guest], 4)?.step).toBe("schedule");
    expect(eventFocus(event, today, { invite: actions.invite }, [])).toBeUndefined();
    expect(eventFocus(event, after, { schedule: actions.schedule }, [])).toBeUndefined();
    expect(eventFocus({ ...event, status: "cancelled" }, today, actions, [guest])).toBeUndefined();
  });

  it("changes the suggestion at the start and end of the event day", () => {
    expect(eventFocus(event, today, actions, [guest], 6)?.step).toBe("schedule");
    expect(eventFocus(event, after, actions, [guest], 6)?.step).toBe("expenses");
    expect(eventFocus({ ...event, status: "completed" }, before, actions, [])?.step).toBe("expenses");
  });
});

describe("shared day preview", () => {
  const item = { id: "a", dayDate: event.event_date, title: "Meet", location: "Hall", startTime: "17:00", endTime: "18:00" };
  const time = (hhmm: string) => Date.parse(event.event_date + "T" + hhmm + "Z");
  it("shows remaining minutes only for the next hour, without rounding to zero", () => {
    expect(eventAgenda(event, time("13:59"), [item])?.minutesUntil).toBeUndefined();
    expect(eventAgenda(event, time("14:00"), [item])?.minutesUntil).toBe(60);
    expect(eventAgenda(event, time("14:59:54"), [item])?.minutesUntil).toBe(1);
    expect(eventAgenda(event, time("15:00"), [item])?.state).toBe("now");
    expect(eventAgenda(event, time("16:00"), [item])).toBeNull();
  });

  it("chooses the earliest valid item, ignoring missing times and unrelated days", () => {
    expect(eventAgenda(event, time("14:35"), [
      { ...item, startTime: "18:00" }, { ...item, dayDate: "2027-07-13", startTime: "16:40" },
      { ...item, startTime: null }, item,
    ])).toMatchObject({ item, state: "next", minutesUntil: 25 });
    expect(eventAgenda(event, time("15:02"), [{ ...item, endTime: null }])).toBeNull();
  });

  it("does not present a cached activity out of context", () => {
    for (const change of [{ timezone: "" }, { status: "cancelled" }, { event_date: null }]) {
      expect(eventAgenda({ ...event, ...change }, time("15:05"), [item])).toBeNull();
    }
    expect(eventAgenda(event, time("15:05"), [])).toBeNull();
    expect(eventAgenda(event, after, [item])).toBeNull();
  });
});
