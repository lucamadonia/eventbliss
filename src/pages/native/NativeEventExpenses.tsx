import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowRight, Check, Clock, Plus } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { useEventAddRequest, type EventAddRequestProps } from "@/hooks/useEventAddRequest";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { BalanceCard } from "@/components/expenses-v2/BalanceCard";
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { EventAction } from "@/components/dashboard/EventSurface";
import { AddExpenseModal } from "./NativeAddExpenseSheet";

interface NativeEventExpensesProps extends EventAddRequestProps {
  eventId?: string;
  eventSlug: string;
  currentParticipantId?: string;
  canAdd: boolean;
  canViewAll: boolean;
  currency: string;
}

type ExpenseStatus = "paid" | "open";
type FilterTab = "alle" | "offen" | "bezahlt";

interface ExpenseShare {
  name: string;
  amount: number; // cents
  paid: boolean;
}

interface Expense {
  id: string;
  title: string;
  category: string;
  currency: string;
  amount: number; // cents
  paidBy: string;
  status: ExpenseStatus;
  shares: ExpenseShare[];
}

interface Settlement {
  from: string;
  to: string;
  amount: number; // cents
  settled: boolean;
}

const FILTER_TABS = [
  { id: "alle", key: "nativeExtra.expenses.filterAll" },
  { id: "offen", key: "nativeExtra.expenses.filterOpen" },
  { id: "bezahlt", key: "nativeExtra.expenses.filterPaid" },
] as const;

// Stable fallbacks so memo dependencies don't churn while the query loads
const EMPTY_PARTICIPANTS: { id: string; name: string }[] = [];
type RawExpense = import("@/integrations/supabase/types").Tables<"expenses"> & { expense_shares: import("@/integrations/supabase/types").Tables<"expense_shares">[] };
const EMPTY_RAW_EXPENSES: RawExpense[] = [];

// Compute simplified settlements from expense data: figure out who owes whom
function computeBalances(rawExpenses: RawExpense[]) {
  // Net balance per participant: positive = owed money, negative = owes money
  const balances = new Map<string, number>();

  rawExpenses.forEach(e => {
    const paidById = e.paid_by_participant_id;
    if (!paidById) return;
    const amountCents = Math.round((e.amount || 0) * 100);

    // The payer is owed the full amount
    balances.set(paidById, (balances.get(paidById) || 0) + amountCents);

    // Each share participant owes their share
    (e.expense_shares || []).forEach((s) => {
      const shareCents = Math.round((s.amount || 0) * 100);
      balances.set(s.participant_id, (balances.get(s.participant_id) || 0) - shareCents);
    });
  });

  return balances;
}

function computeSettlements(balances: Map<string, number>, pMap: Map<string, string>, guestLabel: string): Settlement[] {
  // Simplify debts
  const debtors: { id: string; amount: number }[] = [];
  const creditors: { id: string; amount: number }[] = [];

  balances.forEach((amount, id) => {
    if (amount < -50) debtors.push({ id, amount: -amount }); // owes money
    if (amount > 50) creditors.push({ id, amount }); // owed money
  });

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const newSettlements: Settlement[] = [];
  let di = 0, ci = 0;

  while (di < debtors.length && ci < creditors.length) {
    const transfer = Math.min(debtors[di].amount, creditors[ci].amount);
    if (transfer > 50) {
      newSettlements.push({
        from: pMap.get(debtors[di].id) || guestLabel,
        to: pMap.get(creditors[ci].id) || guestLabel,
        amount: transfer,
        settled: false,
      });
    }
    debtors[di].amount -= transfer;
    creditors[ci].amount -= transfer;
    if (debtors[di].amount < 50) di++;
    if (creditors[ci].amount < 50) ci++;
  }

  return newSettlements;
}

function StatusBadge({ status }: { status: ExpenseStatus }) {
  const { t } = useTranslation();
  const paid = status === "paid";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold",
        paid
          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
          : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
      )}
    >
      {paid ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
      {paid ? t("nativeExtra.expenses.statusPaid", "Bezahlt") : t("nativeExtra.expenses.statusOpen", "Offen")}
    </span>
  );
}

export default function NativeEventExpenses({
  eventId: expectedId, eventSlug, currency, currentParticipantId, canViewAll, canAdd, addRequest, onAddConsumed,
}: NativeEventExpensesProps) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const fmt = useExpenseFormat(currency);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>("alle");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  // Locally toggled "settled" checkmarks (by settlement index)
  const [settledKeys, setSettledKeys] = useState<Set<number>>(() => new Set());

  // Fetch real data from Supabase (cached via TanStack Query)
  const { data, isPending: loading, isError, refetch } = useQuery({
    queryKey: ["native-expenses", eventSlug],
    queryFn: async () => {
      // Get event ID from slug
      const { data: eventData, error: eventError } = await supabase
        .from("events").select("id, settings").eq("slug", eventSlug).single();
      if (eventError || !eventData) throw eventError || new Error("event-unavailable");
      // Budget may be stored in settings JSON
      const settings = eventData.settings as {budget?:number} | null;
      const budget = Math.round(((settings?.budget as number) || 0) * 100);

      // Fetch participants for name mapping
      const { data: parts, error: participantError } = await supabase
        .from("participants").select("id, name").eq("event_id", eventData.id);

      if (participantError) throw participantError;

      // Fetch expenses with shares
      const { data, error } = await supabase
        .from("expenses")
        .select("*, expense_shares(*)")
        .eq("event_id", eventData.id)
        .is("deleted_at", null)
        .order("expense_date", { ascending: false });

      if (error) throw error;
      return {
        eventId: eventData.id,
        budget,
        participants: (parts || []).map(p => ({ id: p.id, name: p.name })),
        raw: (data || []),
      };
    },
  });

  const expensesData = expectedId && data?.eventId !== expectedId ? undefined : data;
  const eventId = expensesData?.eventId ?? null;
  const { trigger, restoreFocus } = useEventAddRequest({
    addRequest, onAddConsumed, loading, failed: isError,
    canAdd: canAdd && (loading || !!eventId),
    open: () => setShowAddForm(true),
    close: () => setShowAddForm(false),
  });
  const budget = expensesData?.budget ?? 0; // cents
  const participantList = expensesData?.participants ?? EMPTY_PARTICIPANTS;
  const rawExpenses = useMemo(() => {
    const rows = expensesData?.raw ?? EMPTY_RAW_EXPENSES;
    return canViewAll ? rows : rows.filter(e => currentParticipantId &&
      (e.paid_by_participant_id === currentParticipantId || e.expense_shares?.some(s => s.participant_id === currentParticipantId)));
  }, [expensesData, currentParticipantId, canViewAll]);

  const participantMap = useMemo(() => {
    const pMap = new Map<string, string>();
    participantList.forEach(p => pMap.set(p.id, p.name));
    return pMap;
  }, [participantList]);

  const expenses = useMemo<Expense[]>(() => rawExpenses.map(e => {

    return {
      id: e.id,
      title: e.description || t("nativeExtra.expenses.defaultTitle", "Ausgabe"),
      category: e.category || "other",
      currency: e.currency || currency,
      amount: Math.round((e.amount || 0) * 100),
      paidBy: participantMap.get(e.paid_by_participant_id || "") || t("nativeExtra.expenses.unknownPayer", "Unbekannt"),
      status: (e.expense_shares?.length && e.expense_shares.every(s => s.is_paid) ? "paid" : "open") as ExpenseStatus,
      shares: (e.expense_shares || []).map((s) => ({
        name: participantMap.get(s.participant_id) || t("nativeExtra.expenses.guest", "Gast"),
        amount: Math.round((s.amount || 0) * 100),
        paid: !!s.is_paid,
      })),
    };
  }), [rawExpenses, participantMap, t, currency]);

  const balances = useMemo(() => computeBalances(rawExpenses), [rawExpenses]);
  const baseSettlements = useMemo(
    () => computeSettlements(balances, participantMap, t("nativeExtra.expenses.guest", "Gast")),
    [balances, participantMap, t]
  );

  // Reset local "settled" toggles whenever the underlying data changes
  useEffect(() => { setSettledKeys(new Set()); }, [baseSettlements]);

  const settlements = useMemo<Settlement[]>(
    () => settledKeys.size === 0
      ? baseSettlements
      : baseSettlements.map((s, i) => (settledKeys.has(i) ? { ...s, settled: true } : s)),
    [baseSettlements, settledKeys]
  );

  // Totals
  const totalCents = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const participantCount = participantMap.size;
  const perPersonCents = participantCount ? Math.round(totalCents / participantCount) : null;
  const budgetPct = budget > 0 ? Math.min((totalCents / budget) * 100, 100) : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach(e => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  // Filtered list
  const filtered = useMemo(() => {
    if (filter === "alle") return expenses;
    return expenses.filter((e) =>
      filter === "offen" ? e.status === "open" : e.status === "paid"
    );
  }, [filter, expenses]);


  const toggleExpand = useCallback(
    (id: string) => {
      haptics.light();
      setExpandedId((prev) => (prev === id ? null : id));
    },
    [haptics]
  );

  const toggleSettled = useCallback(
    (idx: number) => {
      haptics.medium();
      setSettledKeys((prev) => {
        const next = new Set(prev);
        if (next.has(idx)) {
          next.delete(idx);
        } else {
          next.add(idx);
        }
        return next;
      });
    },
    [haptics]
  );

  const refetchExpenses = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["native-expenses", eventSlug] });
  }, [queryClient, eventSlug]);

  if (loading) return <div role="status" className="space-y-4">
    <span className="sr-only">{t("nativeExtra.expenses.loading")}</span>
    {[0, 1, 2].map(n => <div key={n} className="h-24 rounded-[22px] bg-muted motion-safe:animate-pulse" />)}
  </div>;

  const error = <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
    {t("expenses.loadError")}
    <button className="event-filter" type="button" onClick={() => void refetch()}>{t("common.retry")}</button>
  </div>;
  if (!expensesData) return error;

  const sameCurrency = expenses.every(row => row.currency === currency);
  const complete = canViewAll && !isError && sameCurrency && rawExpenses.every(row =>
    row.paid_by_participant_id && participantMap.has(row.paid_by_participant_id) && row.expense_shares?.length &&
    row.expense_shares.every(s => participantMap.has(s.participant_id)) &&
    Math.round(row.amount * 100) === row.expense_shares.reduce((sum, s) => sum + Math.round(s.amount * 100), 0) &&
    !row.expense_shares.some(s => s.is_paid || s.paid_amount)
  );
  const metrics = [];
  if (canViewAll && sameCurrency) {
    metrics.push({ label: t("nativeExtra.expenses.totalSpent"), value: fmt.money(totalCents / 100) });
    if (complete) metrics.push({ label: t("eventStudio.expenses.transfers"), value: settlements.filter(row => !row.settled).length });
  }

  return (
    <div className="space-y-4">
      {isError && error}
      <BalanceCard
        currency={currency} participants={participantList} canViewAll={canViewAll}
        currentParticipantId={currentParticipantId} metrics={metrics}
        balances={complete && !settledKeys.size ? [...balances].map(([participant_id, cents]) =>
          ({ participant_id, net_balance: cents / 100 })) : undefined}
        action={canAdd && <EventAction ref={trigger} onClick={() => { haptics.medium(); setShowAddForm(true); }}>
          <Plus aria-hidden className="size-5" />{t("expenses.addExpense")}
        </EventAction>}
        breakdown={sameCurrency && perPersonCents !== null && <div className="space-y-2 py-2 text-sm">
          <p>{t("expenses.perPerson")} · {fmt.money(perPersonCents / 100)}</p>
          {budget > 0 && <div>
            <p>{t("nativeExtra.budget")} · {fmt.money(budget / 100)}</p>
            <progress aria-label={t("expenses.budgetUsed")} max="100" value={budgetPct} className="w-full" />
          </div>}
        </div>}
      />

      {canViewAll && sameCurrency && categoryTotals.length > 0 && (
        <details className="event-card px-4">
          <summary className="cursor-pointer py-4 text-sm font-semibold">{t("nativeExtra.expenses.categories")}</summary>
          <dl className="space-y-2 pb-4 text-sm">
            {categoryTotals.map(([key, amount]) => (
              <div key={key} className="flex flex-wrap justify-between gap-2">
                <dt>{t(`nativeExtra.expenses.cat.${key}`, key)}</dt>
                <dd className="tabular-nums">{fmt.money(amount / 100)}
                  {totalCents > 0 && " · " + Math.round((amount / totalCents) * 100) + "%"}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <div className="event-rail">
        {FILTER_TABS.map(tab => <button key={tab.id} type="button" className="event-filter shrink-0"
          aria-pressed={filter === tab.id} onClick={() => { haptics.select(); setFilter(tab.id); }}>
          {t(tab.key)}
        </button>)}
      </div>
      <div className="space-y-2">
        {filtered.map(expense => (
          <section key={expense.id} className="event-card">
            <button type="button" className="block w-full rounded-[22px] p-4 text-start" aria-expanded={expandedId === expense.id}
              onClick={() => toggleExpand(expense.id)}>
              <span className="flex flex-wrap items-start justify-between gap-2 font-semibold">
                <span>{expense.title}</span>
                <bdi className="tabular-nums">{fmt.money(expense.amount / 100, expense.currency)}</bdi>
              </span>
              <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{t("expenses.paidBy")} · {expense.paidBy}</span>
                {expense.shares.length > 0 && <StatusBadge status={expense.status} />}
              </span>
            </button>
            {expandedId === expense.id && (
              <div className="space-y-2 border-t border-border p-4 text-sm">
                <h3 className="font-semibold">{t("expenses.splitTitle")}</h3>
                {!expense.shares.length && <span>{t("expenses.noData")}</span>}
                {expense.shares.map((share, idx) => <div key={idx} className="flex flex-wrap items-center justify-between gap-2">
                  <bdi>{share.name}</bdi>
                  <span>{fmt.money(share.amount / 100, expense.currency)}</span>
                  <StatusBadge status={share.paid ? "paid" : "open"} />
                </div>)}
              </div>
            )}
          </section>
        ))}
        {!filtered.length && !isError && <p role="status" className="event-card p-4 text-sm">
          {t(expenses.length ? "nativeExtra.expenses.noneFound" : "expenses.noExpenses")}
          {filter !== "alle" && <button className="event-filter ms-2" onClick={() => setFilter("alle")}>{t("common.reset")}</button>}
        </p>}
      </div>
      {complete && settlements.length > 0 && <section className="space-y-2">
        <h3 className="text-base font-semibold">{t("nativeExtra.expenses.whoOwes")}</h3>
        {settlements.map((s, idx) => (
          <button key={idx} type="button" className="event-card flex min-h-12 w-full flex-wrap items-center gap-2 p-4 text-start text-sm"
            aria-pressed={s.settled} onClick={() => toggleSettled(idx)}>
            <span>{s.from}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /><span>{s.to}</span>
            <span className="ms-auto font-semibold tabular-nums">{fmt.money(s.amount / 100)}</span>
            <StatusBadge status={s.settled ? "paid" : "open"} />
          </button>
        ))}
      </section>}

      {canAdd && showAddForm && eventId && <AddExpenseModal
        onClose={() => setShowAddForm(false)} onCloseAutoFocus={restoreFocus} haptics={haptics} eventId={eventId}
        eventCurrency={currency} participants={participantList} onSaved={refetchExpenses} />}
    </div>
  );
}
