import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ResponsesTab } from "@/components/dashboard/ResponsesTab";
import { ScheduleTab } from "@/components/dashboard/ScheduleTab";
import type { EventData } from "@/hooks/useEvent";
import { attendanceTotals, filterResponses } from "@/components/native/responses/responseHelpers";
import { liveActivity, localEventDay } from "@/lib/schedule-focus";

// On Windows pnpm junctions may resolve the same React package under two path
// casings. Use the renderer's copy here so that hooks share its dispatcher.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const resolveFromTest = createRequire(import.meta.url);
  const fromServer = createRequire(resolveFromTest.resolve("react-dom/server"));
  const React = fromServer("react");
  return { ...React, default: React };
});

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "de" } }),
}));

describe("response dashboard states", () => {
  const event = { settings: null } as EventData;
  const render = (props: Partial<ComponentProps<typeof ResponsesTab>>) => renderToStaticMarkup(
    createElement(ResponsesTab, { event, responses: [], isLoading: false, ...props }),
  );

  it("shows a real zero and only offers the available invitation action", () => {
    const empty = render({});
    expect(empty).toContain(">0</span>");
    expect(empty).not.toContain("nativeGuests.inviteGuests");
    expect(render({ onInvite: vi.fn() })).toContain("nativeGuests.inviteGuests");
  });

  it("does not render a zero count or invitation while loading or after a failure", () => {
    const loading = render({ isLoading: true, onInvite: vi.fn() });
    const failed = render({ loadError: true, onRetry: vi.fn(), onInvite: vi.fn() });
    expect(loading).toContain('aria-busy="true"');
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("common.retry");
    for (const html of [loading, failed]) {
      expect(html).not.toContain("eventStudio.responses.forms");
      expect(html).not.toContain("nativeGuests.inviteGuests");
    }
  });

  it("keeps a fixed date visible even without date votes", () => {
    const html = renderToStaticMarkup(createElement(ScheduleTab, {
      event: { ...event, settings: { date_blocks: { A: "14.07." } }, locked_block: "A" },
      stats: null,
      isLoading: false,
    }));
    expect(html).toContain("14.07.");
    expect(html).toContain("dashboard.schedule.locked");
    expect(html).not.toContain("dashboard.schedule.topRecommendations");
  });
});

describe("form responses", () => {
  const rows = [
    { participant: "Lina", de_city: "Köln", attendance: "yes" },
    { participant: "Ava", de_city: null, attendance: "maybe" },
    { participant: "Lina", de_city: "Bern", attendance: "no" },
    { participant: "İpek", attendance: "custom" },
  ];

  it("counts each form once and never coerces custom answers into an RSVP", () => {
    expect(attendanceTotals(rows)).toEqual({ yes: 1, maybe: 1, no: 1 });
    expect(attendanceTotals([])).toEqual({ yes: 0, maybe: 0, no: 0 });
  });

  it("combines name, city and RSVP filters without mutating the source", () => {
    expect(filterResponses(rows, "alle", " lina ", "de")).toEqual([rows[0], rows[2]]);
    expect(filterResponses(rows, "yes", "KÖLN", "de")).toEqual([rows[0]]);
    expect(filterResponses(rows, "maybe", "Köln", "de")).toEqual([]);
    expect(filterResponses(rows, "no", "  ", "de")).toEqual([rows[2]]);
    expect(filterResponses(rows, "alle", "ipek", "tr")).toEqual([rows[3]]);
    expect(filterResponses(rows, "alle", "", "de")).toEqual(rows);
  });
});

describe("event clock and selected schedule day", () => {
  const day = "2027-07-14";
  const zone = "Europe/Zurich";
  const rows = [
    { id: "untimed", startTime: null, endTime: null },
    { id: "meet", startTime: "00:30", endTime: "01:00" },
    { id: "finish", startTime: "02:00", endTime: null },
  ];
  const at = (utc: string) => liveActivity(rows, day, zone, Date.parse(utc));

  it("uses the event date across UTC midnight and treats end times as exclusive", () => {
    expect(localEventDay(Date.parse("2027-07-13T22:29Z"), zone)).toBe(day);
    expect(at("2027-07-13T22:29Z")).toEqual({ item: rows[1], state: "next" });
    expect(at("2027-07-13T22:30Z")).toEqual({ item: rows[1], state: "now" });
    expect(at("2027-07-13T23:00Z")).toEqual({ item: rows[2], state: "next" });
    expect(at("2027-07-14T00:00Z")).toEqual({ item: rows[2], state: "now" });
    expect(at("2027-07-14T00:01Z")).toBeNull();
  });

  it("does not claim a live event on a different day, without a timezone or without times", () => {
    const now = Date.parse("2027-07-13T22:31Z");
    expect(liveActivity(rows, day, "Asia/Unknown", now)).toBeNull();
    expect(liveActivity(rows, day, null, now)).toBeNull();
    expect(liveActivity([rows[0]], day, zone, now)).toBeNull();
    expect(liveActivity([], day, zone, now)).toBeNull();
    expect(at("2027-07-12T22:31Z")).toBeNull();
    expect(at("2027-07-14T22:31Z")).toBeNull();
  });

  it("uses the first repeated start time when daylight saving ends", () => {
    const repeated = [{ id: "meet", startTime: "02:15", endTime: "02:30" }];
    expect(liveActivity(repeated, "2027-10-31", zone, Date.parse("2027-10-31T00:22Z"))?.state).toBe("now");
    expect(liveActivity(repeated, "2027-10-31", zone, Date.parse("2027-10-31T01:22Z"))).toBeNull();
  });
});
