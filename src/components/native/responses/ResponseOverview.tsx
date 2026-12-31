import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { UserPlus } from "lucide-react";
import { EventAction, EventMetrics, EventSurface } from "@/components/dashboard/EventSurface";
import { attendanceTotals } from "./responseHelpers";

interface ResponseOverviewProps {
  rows: { attendance: string }[];
  context?: ReactNode;
  action?: ReactNode;
  onInvite?: () => void;
}

export function ResponseOverview({ rows, context, action, onInvite }: ResponseOverviewProps) {
  const { t, i18n } = useTranslation();
  const totals = attendanceTotals(rows);
  const number = new Intl.NumberFormat(i18n.language);
  return (
    <EventSurface
      title={<><span className="event-accent tabular-nums">{number.format(rows.length)}</span>{" "}
        {t(rows.length === 1 ? "eventStudio.responses.form" : "eventStudio.responses.forms")}</>}
      context={rows.length ? context : t("dashboard.responses.noResponsesDesc")}
      action={rows.length ? action : onInvite && (
        <EventAction onClick={onInvite}><UserPlus size={18} aria-hidden />{t("nativeGuests.inviteGuests")}</EventAction>
      )}
    >
      {rows.length > 0 && <EventMetrics items={[
        { label: t("nativeResponses.filterYes"), value: number.format(totals.yes) },
        { label: t("nativeResponses.filterMaybe"), value: number.format(totals.maybe) },
        { label: t("nativeResponses.filterNo"), value: number.format(totals.no) },
      ]} />}
    </EventSurface>
  );
}

export function ResponseLoadError({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-4 p-4">
    <span>{t("eventStudio.responses.loadError")}</span>
    {onRetry && <button className="event-filter" type="button" onClick={onRetry}>{t("common.retry")}</button>}
  </div>;
}

export function NoMatchingResponses({ onReset }: { onReset: () => void }) {
  const { t } = useTranslation();
  return <div className="event-card space-y-4 p-4 text-center">
    <p role="status">{t("nativeResponses.noFilterResults")}</p>
    <button className="event-filter" type="button" onClick={onReset}>{t("eventStudio.responses.reset")}</button>
  </div>;
}
