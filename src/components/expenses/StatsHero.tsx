import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BalanceCard } from "@/components/expenses-v2/BalanceCard";
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { EventMetrics } from "@/components/dashboard/EventSurface";

interface StatsHeroProps {
  totalExpenses: number;
  actualExpenses: number;
  plannedExpenses: number;
  perPerson: number;
  participants: { id: string; name: string }[];
  currency: string;
  currentParticipantId?: string;
  balances?: { id: string; balance: number }[];
  transfers?: number;
  canViewAll: boolean;
  action?: ReactNode;
}

/** Legacy totals include estimates. Keep these out of the participant balance. */
export function StatsHero({
  totalExpenses, actualExpenses, plannedExpenses, perPerson, participants,
  balances, currency, currentParticipantId, transfers, canViewAll, action,
}: StatsHeroProps) {
  const { t } = useTranslation();
  const { money } = useExpenseFormat(currency);
  return (
    <BalanceCard
      canViewAll={canViewAll}
      balances={balances?.map(p => ({ participant_id: p.id, net_balance: p.balance }))}
      participants={participants}
      currentParticipantId={currentParticipantId}
      currency={currency}
      action={action}
      metrics={canViewAll ? [
        {label: t("expenses.actualPaid"), value: money(actualExpenses)},
        {label: t("expenses.plannedCosts"), value: money(plannedExpenses)},
        {label: t("eventStudio.expenses.transfers"), value: transfers ?? "—"},
      ] : []}
      breakdown={<EventMetrics items={[
        {label: t("eventStudio.expenses.includingPlanned"), value: money(totalExpenses)},
        {label: t("expenses.perPerson"), value: participants.length ? money(perPerson) : "—"},
      ]} />}
    />
  );
}
