import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ChevronDown, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { EventMetrics, EventSurface } from "@/components/dashboard/EventSurface";
import { personalBalance, type BalanceRow } from "@/lib/expenses-v2/balance-presentation";
import { cn } from "@/lib/utils";
import { useExpenseFormat } from "./useExpenseFormat";

interface BalanceCardProps {
  balances?: BalanceRow[];
  participants: { id: string; name?: string }[];
  currentParticipantId?: string;
  currency: string;
  metrics: { label: string; value: ReactNode }[];
  action?: ReactNode;
  breakdown?: ReactNode;
  canViewAll: boolean;
  loading?: boolean;
}

/** A missing personal balance and a paid-up account are different states.
 * Show only the authenticated participant's amount in the heading. */
export function BalanceCard({
  balances, participants, currentParticipantId, currency, metrics, action,
  canViewAll, breakdown, loading,
}: BalanceCardProps) {
  const { t } = useTranslation();
  const { money } = useExpenseFormat(currency);
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const me = personalBalance(balances, currentParticipantId);
  const Icon = me === null ? Wallet : me === 0 ? CheckCircle2 : me > 0 ? TrendingUp : TrendingDown;
  const rows = canViewAll ? balances?.filter(b => Number.isFinite(b.net_balance)) ?? [] : [];
  const byId = new Map(participants.map(p => [p.id, p.name]));
  const showDetails = canViewAll && (!!breakdown || rows.length > 0);
  const title = loading ? t("expenses.v2.common.loading")
    : me === null ? t("eventStudio.expenses.unavailable")
    : me === 0 ? t("eventStudio.expenses.settled")
    : t(me > 0 ? "eventStudio.expenses.credit" : "eventStudio.expenses.debit", { amount: money(Math.abs(me)) });

  return (
    <EventSurface
      icon={Icon}
      label={t("eventStudio.expenses.balance")}
      title={<span aria-live="polite" className="tabular-nums">{title}
        {me === 0 && !loading && <bdi className="event-accent ms-2">{money(0)}</bdi>}
      </span>}
      action={action}
    >
      {metrics.length > 0 && <EventMetrics items={metrics} />}
      {showDetails && (
        <div>
          <button type="button" className="event-accent flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl text-start text-sm font-semibold"
            aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
            {t("expenses.balances")}
            <ChevronDown aria-hidden className={cn("size-5 motion-safe:transition-transform", expanded && "rotate-180")} />
          </button>
          <div id={id} hidden={!expanded}>
            {breakdown}
            <ul className="divide-y divide-white/15">
              {rows.sort((a, b) => b.net_balance - a.net_balance).map(({ participant_id, net_balance }) => (
                <li key={participant_id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span className="min-w-0 flex-auto">
                    <bdi>{byId.get(participant_id) || t("expenses.unknown")}</bdi>
                    {participant_id === currentParticipantId && <span className="event-accent ms-2">{t("expenses.v2.common.you")}</span>}
                  </span>
                  <bdi className="font-semibold tabular-nums">{net_balance > 0 && "+"}{money(net_balance)}</bdi>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </EventSurface>
  );
}
