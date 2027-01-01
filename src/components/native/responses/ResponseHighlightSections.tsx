import { useTranslation } from "react-i18next";
import { MessageSquare, AlertTriangle, CalendarDays, type LucideIcon } from "lucide-react";
import { type ResponseRow, getInitials } from "./responseHelpers";

interface HighlightProps {
  icon: LucideIcon;
  title: string;
  responses: ResponseRow[];
  field: "suggestions" | "restrictions" | "partial_days";
}

const SKIP_RESTRICTIONS = new Set(["keine", "nein", "no", "none", "-", "n/a", "na", "nichts"]);

function HighlightSection({ icon: Icon, title, responses, field }: HighlightProps) {
  const entries = responses.filter(row => {
    const value = row[field]?.trim();
    return value && (field !== "restrictions" || !SKIP_RESTRICTIONS.has(value.toLowerCase()));
  });
  if (!entries.length) return null;
  return <section className="event-card p-4">
    <h3 className="mb-4 flex items-center gap-2 text-base font-semibold leading-tight">
      <Icon aria-hidden size={18}/>{title} <span className="tabular-nums">({entries.length})</span>
    </h3>
    <ul className="divide-y divide-border">
      {entries.map(row => <li key={row.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
          {getInitials(row.participant)}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{row.participant}</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{row[field]}</p>
        </div>
      </li>)}
    </ul>
  </section>;
}

export function SuggestionsSection({ responses }: { responses: ResponseRow[] }) {
  const { t } = useTranslation();
  return <HighlightSection field="suggestions" icon={MessageSquare} responses={responses}
    title={t("nativeResponses.sections.suggestions")} />;
}

export function RestrictionsSection({ responses }: { responses: ResponseRow[] }) {
  const { t } = useTranslation();
  return <HighlightSection field="restrictions" icon={AlertTriangle} responses={responses}
    title={t("nativeResponses.sections.restrictions")} />;
}

export function PartialAvailabilitySection({ responses }: { responses: ResponseRow[] }) {
  const { t } = useTranslation();
  return <HighlightSection field="partial_days" icon={CalendarDays} responses={responses}
    title={t("nativeResponses.sections.partialAvailability")} />;
}
