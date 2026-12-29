import { afterEach, describe, expect, it, vi } from "vitest";
import {
  homeParty,
  nextBreak,
  upcomingEvents,
} from "@/components/native/smart-home";
import {
  partyMoods,
  smartPlan,
  livePartySize,
  type PlanRequest,
} from "@/components/native/party/smart-plan";
import {
  FREE_SETLIST_LIMIT,
  localGameAvailability,
} from "@/components/native/party/setlist";
import { controllerGameAvailability } from "@/games/party/party-availability";
import type { ControllerPartyData } from "@/games/party/controller-api";
import {
  createPartySession,
  MAX_PARTY_PLAYERS,
} from "@/games/party/session-schema";
import { isGamePremium } from "@/games/premium/gameConfig";
import type { MyEvent } from "@/hooks/useMyEvents";

const defaults: PlanRequest = {
  people: 8,
  mood: "surprise",
  premium: false,
  minutes: 12,
  hidden: new Set(),
};
function roomWith(
  people: number,
  premium: boolean,
  shared: boolean
): ControllerPartyData {
  return {
    party: { host_plays: true, premium, playlist: [], status: "lobby" },
    members: Array.from({ length: people }, (_, i) => ({
      is_host: i === 0,
      controlled_by: shared && i === 1 ? "host" : null,
    })),
    results: [],
  } as ControllerPartyData;
}

afterEach(() => vi.unstubAllGlobals());

describe("Smart Party", () => {
  it("uses the exact time budget before dinner and after a delay", () => {
    const first = smartPlan(defaults);
    expect(first.games.map((g) => g.id)).toEqual(["this-or-that"]);
    expect(first.duration).toBe(7);
    expect(smartPlan({ ...defaults, people: 9 }).duration).toBe(8);
    expect(
      smartPlan({ ...defaults, minutes: 32 }).games.length
    ).toBeGreaterThan(1);
    expect(smartPlan({ ...defaults, minutes: 7, people: 9 }).games).toEqual([]);
    expect(smartPlan({ ...defaults, minutes: 0 }).games).toEqual([]);
    expect(smartPlan({ ...defaults, minutes: NaN }).games).toEqual([]);
    expect(smartPlan({ ...defaults, people: 1 }).games).toEqual([]);
  });
  for (const premium of [false, true]) {
    it(
      "checks time, access, size, uniqueness and rotation across local plans, premium=" +
        premium,
      () => {
        for (let people = 2; people <= 16; people++)
          for (const mood of partyMoods)
            for (const minutes of [12, 15, 30, 60, 90]) {
              const input = { ...defaults, premium, people, mood, minutes };
              const plan = smartPlan(input);
              const ids = plan.games.map((g) => g.id);
              expect(new Set(ids).size).toBe(ids.length);
              expect(plan.duration).toBeLessThanOrEqual(minutes);
              expect(plan.teams).toBe(people > MAX_PARTY_PLAYERS);
              expect(
                plan.games.every(
                  (g) =>
                    localGameAvailability(g.id, plan.seats).startable &&
                    !g.locked
                )
              ).toBe(true);
              if (!premium)
                expect(ids.length).toBeLessThanOrEqual(FREE_SETLIST_LIMIT);
              if (minutes >= 15)
                expect(ids.length, JSON.stringify(input)).toBeGreaterThan(0);
              if (plan.alternatives)
                expect(smartPlan({ ...input, offset: 1 }).games[0].id).not.toBe(
                  ids[0]
                );
            }
      }
    );
    it(
      "derives eligibility from server members including shared phones, premium=" +
        premium,
      () => {
        for (let people = 2; people <= 12; people++)
          for (const shared of [true, false]) {
            const room = roomWith(people, premium, shared);
            expect(livePartySize(room)).toBe(people);
            for (const mood of partyMoods)
              for (const minutes of [15, 30, 60, 90]) {
                const plan = smartPlan({
                  ...defaults,
                  premium: !premium,
                  room,
                  mood,
                  minutes,
                });
                expect(plan.seats).toBe(people);
                expect(plan.teams).toBe(false);
                expect(plan.duration).toBeLessThanOrEqual(minutes);
                if (!premium)
                  expect(plan.games.length).toBeLessThanOrEqual(
                    FREE_SETLIST_LIMIT
                  );
                for (const game of plan.games) {
                  const fit = controllerGameAvailability(game.id, room);
                  expect(
                    fit.startable &&
                      fit.sittingOut === 0 &&
                      fit.activePlayers === people
                  ).toBe(true);
                }
              }
          }
      }
    );
  }
  it("excludes hidden games, exhausted trials, banned seats and a spectating host", () => {
    vi.stubGlobal("localStorage", { getItem: () => "100" });
    const plan = smartPlan({
      ...defaults,
      minutes: 90,
      hidden: new Set(["this-or-that"]),
    });
    expect(plan.games.length).toBeGreaterThan(0);
    expect(
      plan.games.every((g) => !isGamePremium(g.id) && g.id !== "this-or-that")
    ).toBe(true);
    const room = roomWith(3, false, true);
    room.members[2].banned = true;
    room.party.host_plays = false;
    expect(livePartySize(room)).toBe(1);
    expect(smartPlan({ ...defaults, room }).games).toEqual([]);
  });
});

describe("Smart Home", () => {
  it("sorts by calendar dates, handling equal days and the daylight saving boundary", () => {
    const now = new Date(2026, 2, 28, 23, 59);
    const item = (event_date: string, extra: Partial<MyEvent> = {}) =>
      ({ event_date, ...extra } as MyEvent);
    const list = upcomingEvents(
      [
        item("2026-03-30"),
        item("2026-03-27"),
        item("2026-03-28", { archived_at: "x" }),
        item("2026-03-29", { status: "cancelled" }),
        item("2026-03-28"),
        item("2026-03-28", { is_organizer: true }),
        item("invalid"),
      ],
      now
    );
    expect(list.map((i) => i.days)).toEqual([0, 0, 2]);
    expect(list[0].event.is_organizer).toBe(true);
  });
  it("does not interrupt ongoing activities or squeeze a game into the final seconds", () => {
    const now = new Date(2026, 11, 29, 19, 18);
    const dinner = { title: "Dinner", start_time: "19:30", end_time: null };
    expect(nextBreak([dinner], now)?.minutes).toBe(12);
    expect(
      nextBreak([{ ...dinner, start_time: "19:50:00" }], now)?.minutes
    ).toBe(32);
    expect(
      nextBreak(
        [dinner, { ...dinner, start_time: "19:00", end_time: "19:21" }],
        now
      )
    ).toBeUndefined();
    expect(
      nextBreak([dinner, { ...dinner, start_time: "19:18:45" }], now)
    ).toBeUndefined();
  });
  it("keeps an empty local lobby out of the spotlight and routes controller sessions to their own room", () => {
    const session = createPartySession("home");
    expect(homeParty(session)).toBeUndefined();
    session.playMode = "controllers";
    session.playlist = ["this-or-that", "bomb"];
    session.playlistActive = true;
    session.currentGameId = "this-or-that";
    expect(homeParty(session)).toMatchObject({
      path: "/party/controllers",
      current: "this-or-that",
      next: "bomb",
    });
    session.isActive = false;
    expect(homeParty(session)).toBeUndefined();
  });
});
