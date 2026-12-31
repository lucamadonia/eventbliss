import type { EventData } from "@/hooks/useEvent";

interface MessageContext {
  event: Pick<EventData, "name" | "honoree_name" | "access_code" | "event_type" | "currency">;
  surveyLink: string;
  eventDate: string;
  deadline: string;
  destination: string;
  meetingPoint: string;
  meetingTime: string;
  participants?: number;
  responses?: number;
  responseSummary?: string;
}

// Use the same resolved body for preview, clipboard, WhatsApp and AI. Both legacy
// database templates and the locale bundles use {{tokens}}, with different names.
export function resolveEventMessage(template: string, context: MessageContext) {
  const { event, surveyLink, meetingPoint, meetingTime } = context;
  const honoree = event.honoree_name?.trim() || event.name;
  const values: Record<string, string | undefined> = {
    honoree, honoree_name: honoree, eventName: event.name,
    surveyLink, link: surveyLink, accessCode: event.access_code ?? undefined, code: event.access_code ?? undefined,
    eventDate: context.eventDate, deadline: context.deadline, destination: context.destination,
    meetingPoint, meeting_point: meetingPoint, meetingTime, meeting_time: meetingTime,
    totalCount: context.participants?.toString(), responseCount: context.responses?.toString(),
    depositDeadline: "…",
  };

  return template.split("\n").map(line => {
    // Anonymous submissions and participant seats don't share a denominator.
    if (/\{\{\s*responseCount\s*\}\}/.test(line) && /\{\{\s*totalCount\s*\}\}/.test(line)) {
      return context.responses == null ? "" : context.responseSummary ?? "";
    }
    return line
      .replace(/(?:€\s*)?\{\{\s*(?:budgetPerPerson|depositAmount|cashAmount)\s*\}\}(?:\s*€)?/g,
        () => event.currency ? "… " + event.currency : "…")
      .replace(/\{\{\s*(\w+)\s*\}\}/g, (_token, name: string) =>
        Object.prototype.hasOwnProperty.call(values, name) ? values[name] || "—" : "…");
  }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
