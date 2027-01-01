import { describe, expect, it } from "vitest";
import { keptSections, nativeSectionVisible, railOffset, resolveSection } from "@/lib/event-sections";
import { calendarDay, eventGroups, filterGuests } from "@/lib/event-list";
import type { Participant } from "@/hooks/useEvent";
import type { MyEvent } from "@/hooks/useMyEvents";

const limited = {
  can_edit_settings: false, can_view_responses: false, can_add_expenses: false, can_view_all_expenses: false,
};

describe("event sections", () => {
  it("applies switches even to hosts and keeps delegated permissions separate", () => {
    expect(nativeSectionVisible("marketplace", ["marketplace"], true, limited)).toBe(false);
    expect(nativeSectionVisible("einstellungen", [], true, limited)).toBe(true);
    for (const id of ["einstellungen","formular","antworten","ausgaben"]) {
      expect(nativeSectionVisible(id, [], false, limited)).toBe(false);
    }
    expect(nativeSectionVisible("formular", [], false, { ...limited, can_edit_settings:true })).toBe(true);
    expect(nativeSectionVisible("antworten", [], false, { ...limited, can_edit_settings:true })).toBe(false);
    expect(nativeSectionVisible("ausgaben", [], false, { ...limited, can_view_all_expenses:true })).toBe(true);
    expect(nativeSectionVisible("zeitplan", [], false, limited)).toBe(true);
  });

  it("drops previously visited panels immediately when a role is restricted", () => {
    const allowed = [{id:"uebersicht"}, {id:"gaeste"}, {id:"zeitplan"}];
    const visited = new Set(["gaeste","antworten","einstellungen"]);
    const fallback = resolveSection(allowed.map(tab => tab.id), "antworten");
    expect(fallback).toBe("uebersicht");
    expect(keptSections(allowed, visited, fallback)).toEqual(allowed.slice(0,2));
    expect(resolveSection(["planner","messages"], "overview")).toBe("planner");
    expect(resolveSection([], "overview")).toBeUndefined();
  });

  it("uses a permitted deep link and moves only a clipped item into view in either direction", () => {
    expect(resolveSection(["uebersicht","zeitplan"], "zeitplan")).toBe("zeitplan");
    const rail = {left:20, right:200};
    expect(railOffset(rail,{left:120,right:240})).toBe(40);
    expect(railOffset(rail,{left:-10,right:100})).toBe(-30);
    expect(railOffset(rail,{left:20,right:195})).toBe(0);
  });
});

const now = new Date("2026-07-14T23:15:00Z");
function event(id: string, day: string | null, status="planning"): MyEvent {
  return {id, slug:id, name:id, status, event_date:day, event_type:"other", timezone:"Europe/Zurich",
    created_at:now.toISOString(), archived_at:null, deleted_at:null, honoree_name:"", participant_count:0, is_organizer:true};
}

describe("the events list", () => {
  const events = [event("autumn","2026-09-10"),event("undated",null),event("yesterday","2026-07-14"),
    event("today","2026-07-15"),event("cancelled","2026-07-15","cancelled")];
  it("uses the calendar day at the venue", () => {
    expect(calendarDay(now, "Europe/Zurich")).toBe("2026-07-15");
    expect(calendarDay(now, "America/New_York")).toBe("2026-07-14");
  });
  it("features one eligible event and keeps every other entry exactly once", () => {
    const { next, upcoming, past, undated } = eventGroups(events,false,"",now);
    expect(next?.id).toBe("today");
    expect(upcoming.map(e=>e.id)).toEqual(["cancelled","autumn"]);
    expect(past).toEqual([events[2]]);
    expect(undated).toEqual([events[1]]);
  });
  it("never features a search hit, archive item, undated or past event", () => {
    const result = eventGroups(events,false," TODay ",now);
    expect(result.next).toBeUndefined();
    expect(result.upcoming).toEqual([events[3]]);
    expect(eventGroups(events,true,"",now).next).toBeUndefined();
    expect(eventGroups(events.slice(1,3),false,"",now).next).toBeUndefined();
    expect(eventGroups([],false,"",now).matches).toHaveLength(0);
  });
  it("keeps a true zero separate from an unknown count", () => {
    const zero = {...events[0],confirmed_count:0};
    expect(eventGroups([zero],false,"",now).next?.confirmed_count).toBe(0);
    expect(eventGroups(events,false,"",now).next?.confirmed_count).toBeUndefined();
  });
  it("filters only the guest records that were supplied and preserves same names", () => {
    const people: Participant[] = [null,"guest@example.test"].map((email,i) => ({
      name:"Alex", email, id:String(i), role:"guest", status:"invited", avatar_url:null,
    }));
    expect(filterGuests(people," AlEx ")).toEqual(people);
    expect(filterGuests(people,"@example")).toEqual([people[1]]);
    expect(filterGuests(people,"unknown")).toEqual([]);
    expect(filterGuests(people,"")).toBe(people);
  });
});
