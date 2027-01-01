import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { HomeEventTickets } from "@/components/native/HomeEventTickets";
import type { MyEvent } from "@/hooks/useMyEvents";

// pnpm junctions on Windows can load a second React instance outside the renderer.
vi.mock("react", async () => {
  const { createRequire } = await import("node:module");
  const fromHere = createRequire(import.meta.url);
  const React = createRequire(fromHere.resolve("react-dom/server"))("react");
  return { ...React, default: React };
});

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ i18n: { language: "de" }, t: (key: string) => key }),
}));

function event(id: string, data: Partial<MyEvent> = {}): MyEvent {
  return {
    id, slug: id, name: id, event_type: "bachelor", event_date: null,
    status: "active", honoree_name: "", created_at: "2025-01-01",
    archived_at: null, deleted_at: null, is_organizer: true,
    participant_count: 0, ...data,
  };
}

function render(events: MyEvent[], loading = false) {
  return renderToStaticMarkup(createElement(HomeEventTickets, { events, loading, onOpen: vi.fn() }));
}

it("keeps loaded tickets when refreshing and distinguishes initial loading from empty", () => {
  expect(render([])).toBe("");
  expect(render([], true)).toContain('aria-busy="true"');
  const refreshing = render([event("Sommerfest")], true);
  expect(refreshing).toContain("Sommerfest");
  expect(refreshing).not.toContain("native-skeleton");
  expect(refreshing).not.toContain("<time");
});

it("does not turn a missing count into zero or use the RSVP count as the participant count", () => {
  expect(render([event("A")])).not.toContain("native.home.participants");
  expect(render([event("B", { confirmed_count: 0 })])).toContain("0 native.home.participants");
  const html = render([event("C", { confirmed_count: 2, participant_count: 7 })]);
  expect(html).toContain("7 native.home.participants");
});

it("prioritizes upcoming dates once, keeps calendar days and uses different covers", () => {
  const html = render([
    event("Offen"),
    event("Zweites", { event_date: "2099-05-04" }),
    event("Erstes", { event_date: "2099-04-03" }),
    event("D"), event("E"), event("F"),
  ]);
  expect([...html.matchAll(/<bdi>(.*?)<\/bdi>/g)].map(match => match[1]))
    .toEqual(["Erstes", "Zweites", "Offen", "D", "E"]);
  expect(html).toContain("3. April 2099");
  expect(new Set([...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(match => match[1])).size).toBe(5);
  expect(html).toContain("native.home.allEvents");
});
