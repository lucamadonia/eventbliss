import type { EventData } from "@/hooks/useEvent";

type SettingsSource = Pick<EventData, "settings" | "locked_block" | "survey_deadline" | "is_form_locked" | "currency">;

export function readEventSettings(event: SettingsSource) {
  return {
    formLocked: event.settings?.form_locked ?? event.is_form_locked ?? false,
    lockedBlock: event.settings?.locked_block ?? event.locked_block ?? "",
    deadline: event.survey_deadline ?? "",
    currency: event.currency || "EUR",
    publicTabs: event.settings?.public_visible_tabs ?? ["overview", "planner", "schedule", "messages"],
  };
}

export type SettingsDraft = ReturnType<typeof readEventSettings>;

export function settingsChanged(current: SettingsDraft, draft: SettingsDraft) {
  return current.formLocked !== draft.formLocked || current.lockedBlock !== draft.lockedBlock ||
    current.currency !== draft.currency ||
    (current.deadline !== draft.deadline && Date.parse(current.deadline) !== Date.parse(draft.deadline)) ||
    current.publicTabs.length !== draft.publicTabs.length ||
    current.publicTabs.some(tab => !draft.publicTabs.includes(tab));
}

// Confirming a date is a separate, immediate action on the existing endpoint.
// Never include the unsubmitted currency, visibility or deadline with it.
export function settingsRequest(eventId: string, draft: SettingsDraft, lock?: string) {
  if (lock) return { event_id: eventId, locked_block: lock, status: "active" };
  return {
    event_id: eventId,
    settings: {
      form_locked: draft.formLocked,
      locked_block: draft.lockedBlock || null,
      public_visible_tabs: draft.publicTabs,
    },
    survey_deadline: draft.deadline || null,
    currency: draft.currency,
  };
}

// datetime-local expects local wall time. Slicing an ISO string directly shows UTC.
export function deadlineInput(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" :
    new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
