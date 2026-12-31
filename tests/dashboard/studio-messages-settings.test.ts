import { describe, expect, it } from "vitest";
import { readEventSettings, settingsChanged, settingsRequest, deadlineInput } from "@/components/dashboard/event-settings";
import { resolveEventMessage } from "@/components/dashboard/event-message";

const base = readEventSettings({
  settings: null, is_form_locked: false, locked_block: null, survey_deadline: null, currency: "CHF",
});

describe("event settings", () => {
  it("only flags real edits, ignoring reordered public tabs and equivalent dates", () => {
    const saved = { ...base, deadline: "2027-07-14T08:30:00Z" };
    expect(settingsChanged(saved, { ...saved, publicTabs: [...saved.publicTabs].reverse(),
      deadline: "2027-07-14T10:30:00+02:00" })).toBe(false);
    expect(settingsChanged(base, { ...base, formLocked: true })).toBe(true);
    expect(settingsChanged(base, saved)).toBe(true);
  });

  it("separates immediate date confirmation from unsaved currency and visibility", () => {
    const draft = { ...base, currency: "USD", publicTabs: ["overview"] };
    expect(settingsRequest("event", draft, "A")).toEqual({
      event_id: "event", locked_block: "A", status: "active",
    });
    expect(settingsRequest("event", draft)).toEqual({
      event_id: "event", currency: "USD", survey_deadline: null,
      settings: { form_locked: false, locked_block: null, public_visible_tabs: ["overview"] },
    });
  });

  it("round trips datetime-local values in the device time zone", () => {
    const local = "2027-08-03T22:15";
    expect(deadlineInput(new Date(local).toISOString())).toBe(local);
    expect(deadlineInput("")).toBe("");
    expect(deadlineInput("not a date")).toBe("");
  });
});

const context = {
  event: { name: "Sommerfest $&", honoree_name: "", event_type: "corporate", access_code: null, currency: "CHF" },
  surveyLink: "https://example.test/event", eventDate: "12. Juli", deadline: "10. Juli",
  destination: "[place]", meetingPoint: "[meeting point]", meetingTime: "[time]",
};

describe("event message preview", () => {
  it("handles user text literally and never fills in an example access code", () => {
    expect(resolveEventMessage("🎉 {{honoree_name}} / {{eventName}} / {{code}}", context))
      .toBe("🎉 Sommerfest $& / Sommerfest $& / —");
  });

  it("renders database and locale tokens identically", () => {
    const named = { ...context, event: { ...context.event, honoree_name: "Marie", access_code: "CODE" } };
    expect(resolveEventMessage("{{honoree_name}} {{ link }} {{code}}", named))
      .toBe(resolveEventMessage("{{honoree}} {{surveyLink}} {{accessCode}}", named));
  });

  it("keeps zero, hides unknown response counts and never divides by seats", () => {
    const text = "👋\n{{responseCount}} / {{totalCount}}";
    expect(resolveEventMessage(text, context)).toBe("👋");
    expect(resolveEventMessage(text, { ...context, participants: 12, responses: 0, responseSummary: "Replies 0" }))
      .toBe("👋\nReplies 0");
  });

  it("does not invent a deposit deadline or mix currencies", () => {
    expect(resolveEventMessage("€{{depositAmount}} {{depositDeadline}} {{budgetPerPerson}} €", context))
      .toBe("… CHF … … CHF");
  });
});
