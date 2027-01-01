import { useState, useMemo, useEffect, useRef, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";
import {
  Plus,
  ArrowLeft,
  AlertCircle,
  Circle,
  CheckCircle2,
  Receipt as ReceiptIcon,
} from "lucide-react";
import { toast } from "sonner";
import { EventAction, EventMetrics } from "@/components/dashboard/EventSurface";
import { cn } from "@/lib/utils";
import { useEvent } from "@/hooks/useEvent";
import { useParticipantPermissions } from "@/hooks/useParticipantPermissions";
import { useHaptics } from "@/hooks/useHaptics";
import { useEventAddRequest, type EventAddRequestProps } from "@/hooks/useEventAddRequest";
import { useShake } from "@/hooks/useShake";
import {
  useExpensesV2,
  useBalances,
  useSimplifiedDebts,
  useDeleteExpenseV2,
  useRestoreExpenseV2,
  useExpenseCategories,
} from "@/hooks/expenses";
import type { EventData, Participant } from "@/hooks/useEvent";
import type { ExpenseCategory } from "@/lib/expenses-v2/types";
import { BalanceCard } from "@/components/expenses-v2/BalanceCard";
import { AddExpenseSheet } from "@/components/expenses-v2/AddExpenseSheet";
import { ExpenseRow } from "@/components/expenses-v2/ExpenseRow";
import { ExpenseDetailSheet } from "@/components/expenses-v2/ExpenseDetailSheet";
import { SettlementFlow } from "@/components/expenses-v2/SettlementFlow";
import { SettledList } from "@/components/expenses-v2/SettledList";
import { ActivityTimeline } from "@/components/expenses-v2/ActivityTimeline";
import { RecurringPanel } from "@/components/expenses-v2/RecurringPanel";
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { Confetti } from "@/components/expenses-v2/Confetti";
import { groupSettled } from "@/lib/expenses-v2/balance-presentation";

type Tab = "list" | "settle" | "stats" | "timeline" | "recurring";

// Lazy: recharts is heavy — load the stats panel only when the tab opens.
const ExpenseStats = lazy(() => import("@/components/expenses-v2/ExpenseStats"));

interface EventExpensesV2Props extends EventAddRequestProps {
  /** When embedded in a dashboard, the parent passes already-loaded data so
      we skip a redundant get-event round-trip. Standalone route omits these. */
  event?: EventData | null;
  participants?: Participant[];
}

export default function EventExpensesV2({
  event: eventProp, participants: participantsProp, addRequest, onAddConsumed,
}: EventExpensesV2Props = {}) {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  // Only fetch when the parent didn't already provide the event (deep-link route).
  const fetched = useEvent(eventProp ? undefined : slug);
  const event = eventProp ?? fetched.event;
  const embedded = !!eventProp;
  const participants = participantsProp ?? fetched.participants;
  const eventLoading = eventProp ? false : fetched.isLoading;

  const { permissions, currentParticipant, allowedTabs } = useParticipantPermissions(event, participants);
  const eventId = (embedded || allowedTabs.includes("expenses")) ? event?.id : undefined;
  const currency = event?.currency || "EUR";
  const fmt = useExpenseFormat(currency);
  const canViewAll = permissions.can_view_all_expenses;
  const canAdd = permissions.can_add_expenses;
  const currentParticipantId = currentParticipant?.id;

  const categoryQuery = useExpenseCategories(eventId);
  const { data: categories = [] } = categoryQuery;
  const categoriesById = useMemo(() => {
    const m = new Map<string, ExpenseCategory>();
    categories.forEach((c) => m.set(c.id, c));
    return m;
  }, [categories]);

  // Single mapped-participants identity so child sheets don't reset on every
  // parent re-render (a fresh inline array would wipe the add-expense form).
  const mappedParticipants = useMemo(
    () => (participants ?? []).map((p) => ({ id: p.id, name: p.name ?? undefined })),
    [participants],
  );

  const list = useExpensesV2(eventId);
  const balance = useBalances(eventId);
  const debts = useSimplifiedDebts(eventId);
  const deleteExpense = useDeleteExpenseV2(eventId ?? "");
  const restoreExpense = useRestoreExpenseV2(eventId ?? "");
  const lastDeletedIdRef = useRef<string | null>(null);
  const [selectedTab, setTab] = useState<Tab>("list");
  const [addOpen, setAddOpen] = useState(false);
  const [confettiFire, setConfettiFire] = useState(false);
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);

  const expenseQueries = [list, balance, debts, categoryQuery];
  const failed = expenseQueries.filter(q => q.isError);
  const { trigger, restoreFocus } = useEventAddRequest({
    addRequest, onAddConsumed,
    canAdd: canAdd && !!eventId,
    loading: expenseQueries.some(q => q.isPending),
    failed: failed.length > 0,
    open: () => {
      if (addOpen || detailExpenseId) return;
      setTab("list");
      setAddOpen(true);
    },
    close: () => setAddOpen(false),
  });

  const items = useMemo(() => {
    const rows = list.data?.items ?? [];
    if (canViewAll) return rows;
    return currentParticipantId ? rows.filter(row =>
      row.payers?.some(p => p.participant_id === currentParticipantId) ||
      row.shares?.some(p => p.participant_id === currentParticipantId)
    ) : [];
  }, [list.data, canViewAll, currentParticipantId]);
  const detailExpense = items.find(row => row.id === detailExpenseId) ?? null;
  const simplifiedDebts = canViewAll ? debts.data : debts.data?.filter(d =>
    currentParticipantId && [d.from_participant_id, d.to_participant_id].includes(currentParticipantId));
  const summary = canViewAll ? list.data?.summary : undefined;
  const grouped = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const e of items) {
      const d = (e.expense_date || e.created_at).slice(0, 10);
      const group = map.get(d) ?? [];
      group.push(e);
      map.set(d, group);
    }
    return [...map.entries()].sort(([a],[b]) => b.localeCompare(a));
  }, [items]);

  const allSettled = canViewAll && !balance.isError && !debts.isError && !list.isError &&
    debts.data?.length === 0 && groupSettled(balance.data, participants);
  useEffect(() => {
    if (!allSettled || !summary?.count || reduced || addRequest !== undefined || addOpen) return;
    const key = `expenses-celebrated-${eventId}`;
    if (!sessionStorage.getItem(key)) {
      setConfettiFire(true);
      sessionStorage.setItem(key, "1");
      void haptics.celebrate();
    }
  }, [allSettled, summary?.count, eventId, haptics, reduced, addRequest, addOpen]);

  const undo = () => {
    const id = lastDeletedIdRef.current;
    if (!id || !canAdd) return;
    restoreExpense.mutate({ id });
    lastDeletedIdRef.current = null;
    void haptics.light();
  };
  useShake(undo, { enabled: !!eventId && canAdd });

  if (eventLoading) return <ExpenseLoader />;
  if (!event || !eventId) {
    return <div className="safe-top mx-auto max-w-xl p-5">
      <button type="button" className="event-filter mb-4" onClick={() => navigate(-1)}>
        <ArrowLeft className="size-5 rtl:rotate-180" />{t("common.back")}
      </button>
      {fetched.errorKind === "network" ? <ExpenseError retry={fetched.refetch} /> :
        <p role="status">{t("expenses.notFound")}</p>}
    </div>;
  }

  const handleDelete = (id: string) => {
    if (deleteExpense.isPending) return;
    deleteExpense.mutate({ id }, {
      onSuccess: () => {
        setDetailExpenseId(null);
        lastDeletedIdRef.current = id;
        toast(t("expenses.deleted"), {
          description: t("eventStudio.expenses.shake"), duration: 10000,
          action: { label: t("eventStudio.expenses.undo"), onClick: () => {
            if (lastDeletedIdRef.current === id) undo();
          } },
        });
      },
    });
  };
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "list", label: t("eventStudio.expenses.entries"), count: list.data && items.length },
    { id: "settle", label: t("expenses.settleUp"), count: simplifiedDebts?.length },
    { id: "stats", label: t("expenses.analytics") },
    { id: "recurring", label: t("eventStudio.expenses.recurring") },
    { id: "timeline", label: t("expenses.v2.stats.trend") },
  ];
  const visibleTabs = tabs.filter(item => canViewAll || item.id === "list" || item.id === "settle");
  const tab = visibleTabs.some(item => item.id === selectedTab) ? selectedTab : "list";
  const metrics = [];
  if (summary) metrics.push({ label: t("nativeExtra.expenses.totalSpent"), value: fmt.money(summary.totalAmount) });
  if (simplifiedDebts) metrics.push({ label: t("eventStudio.expenses.transfers"), value: simplifiedDebts.length });

  return (
    <div className={cn("min-w-0 text-foreground", !embedded &&
      "event-dashboard safe-top mx-auto min-h-screen max-w-4xl bg-background px-5 pb-[calc(2rem+env(safe-area-inset-bottom))]")}>
      {confettiFire && !reduced && <Confetti fire onDone={() => setConfettiFire(false)} />}
      {!embedded && (
        <header className="mb-4 flex items-center gap-2 py-2">
          <button type="button" onClick={() => navigate(-1)} aria-label={t("common.back")}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-muted">
            <ArrowLeft className="size-5 rtl:rotate-180" />
          </button>
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h1 className="text-xl font-semibold">{t("expenses.title")}</h1>
            <p className="text-sm text-muted-foreground">{event.name}</p>
          </div>
        </header>
      )}

      <BalanceCard
        balances={balance.isError || list.isError || debts.isError || !list.data ? undefined : balance.data}
        participants={mappedParticipants}
        currentParticipantId={currentParticipantId}
        currency={currency}
        canViewAll={canViewAll}
        loading={balance.isLoading || list.isLoading}
        metrics={metrics}
        action={canAdd && tab === "list" && (
          <EventAction ref={trigger} onClick={() => { void haptics.medium(); setAddOpen(true); }}>
            <Plus className="size-5" aria-hidden />{t("expenses.addExpense")}
          </EventAction>
        )}
        breakdown={summary && <EventMetrics items={[
          {label:t("nativeExtra.expenses.statusOpen"), value:fmt.money(summary.openAmount)},
          {label:t("expenses.v2.common.settledLabel"), value:fmt.money(summary.settledAmount)},
        ]} />}
      />
      {failed.length > 0 && <ExpenseError retry={() => failed.forEach(q => void q.refetch())} />}
      <div className="event-rail my-4" role="group" aria-label={t("expenses.title")}>
        {visibleTabs.map(({ id, label, count }) => (
          <button key={id} type="button" className="event-filter shrink-0" aria-pressed={tab === id}
            onClick={() => { if (tab !== id) { void haptics.select(); setTab(id); } }}>
            {label}{count !== undefined && <span className="tabular-nums">{count}</span>}
          </button>
        ))}
      </div>

      {(tab === "list" || tab === "stats") && list.isLoading && <ExpenseLoader />}
      {tab === "list" && list.data && (items.length ? (
        <div className="space-y-6">
          {grouped.map(([date, rows]) => (
            <section key={date} className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{fmt.longDate(date + "T12:00:00")}</h3>
              {rows.map(expense => (
                <ExpenseRow key={expense.id} expense={expense} participants={mappedParticipants}
                  category={(expense.category_id && categoriesById.get(expense.category_id)) ||
                    { name: expense.category, emoji: expense.emoji }}
                  currentParticipantId={currentParticipantId} currency={currency}
                  onTap={setDetailExpenseId} onDelete={canAdd ? handleDelete : undefined}
                />
              ))}
            </section>
          ))}
        </div>
      ) : <div className="event-card p-6 text-center">
        <ReceiptIcon aria-hidden className="mx-auto mb-2 size-6 text-muted-foreground" />
        <p className="text-sm">{t("expenses.noExpenses")}</p>
      </div>)}

      {tab === "settle" && <div className="space-y-6">
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold"><Circle className="size-4" aria-hidden />
            {t("eventStudio.expenses.transfers")}
          </h3>
          {debts.isLoading ? <ExpenseLoader /> : simplifiedDebts?.length ?
            <SettlementFlow eventId={eventId} debts={simplifiedDebts} participants={mappedParticipants}
              currentParticipantId={currentParticipantId} currency={currency} onSettled={() => void haptics.success()} /> :
            !failed.length && <p className="event-card p-4 text-sm">{t("expenses.v2.settle.noOpenAmounts")}</p>}
        </section>
        {canViewAll && <section>
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <CheckCircle2 className="size-4" aria-hidden />{t("eventStudio.expenses.history")}
          </h3>
          <SettledList eventId={eventId} participants={participants}
            currentParticipantId={currentParticipantId} currency={currency} />
        </section>}
      </div>}

      {tab === "stats" && summary && (
        <Suspense fallback={<ExpenseLoader />}>
          <ExpenseStats items={items} summary={summary} participants={mappedParticipants}
            categoriesById={categoriesById} currency={currency}
            budget={typeof (event.settings as Record<string, unknown> | null)?.budget === "number"
              ? ((event.settings as Record<string, unknown>).budget as number) : null} />
        </Suspense>
      )}
      {tab === "recurring" && <RecurringPanel eventId={eventId} participants={participants}
        currency={currency} defaultPayerId={currentParticipantId} canAdd={canAdd} />}
      {tab === "timeline" && <ActivityTimeline eventId={eventId} participants={participants} currency={currency} />}

      {canAdd && <AddExpenseSheet open={addOpen} onClose={() => setAddOpen(false)} onCloseAutoFocus={restoreFocus}
        eventId={eventId} participants={mappedParticipants} currency={currency} defaultPayerId={currentParticipantId} />}
      <ExpenseDetailSheet
        open={!!detailExpense}
        onDelete={canAdd ? handleDelete : undefined}
        deleting={deleteExpense.isPending}
        onClose={() => setDetailExpenseId(null)}
        expense={detailExpense}
        participants={mappedParticipants}
        category={detailExpense ? (detailExpense.category_id && categoriesById.get(detailExpense.category_id)) ||
          { name: detailExpense.category, emoji: detailExpense.emoji } : null}
        currentParticipantId={currentParticipantId}
        currency={currency}
      />
    </div>
  );
}

function ExpenseLoader() {
  const { t } = useTranslation();
  return <div className="space-y-2" role="status">
    <span className="sr-only">{t("nativeExtra.expenses.loading")}</span>
    {[0, 1, 2].map(n => <div key={n} className="h-20 rounded-3xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

function ExpenseError({ retry }: { retry: () => void }) {
  const { t } = useTranslation();
  return <div role="alert" className="event-card mt-4 flex flex-wrap items-center gap-2 p-4 text-sm">
    <AlertCircle aria-hidden className="size-5" />
    <span className="flex-1">{t("expenses.loadError")}</span>
    <button className="event-filter" type="button" onClick={retry}>{t("common.retry")}</button>
  </div>;
}
