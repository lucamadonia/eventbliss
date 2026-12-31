import { useState, useEffect, useMemo } from "react";
import { edgeHeaders } from "@/lib/edge";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Plus,
  AlertCircle,
  Receipt,
  ChevronDown,
  Eye,
  EyeOff,
  Crown,
} from "lucide-react";
import { useEvent } from "@/hooks/useEvent";
import { usePremium } from "@/hooks/usePremium";
import { useParticipantPermissions } from "@/hooks/useParticipantPermissions";
import { EventAction } from "@/components/dashboard/EventSurface";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from '@/integrations/supabase/types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

// New expense components
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { StatsHero } from "@/components/expenses/StatsHero";
import { ExpenseCharts } from "@/components/expenses/ExpenseCharts";
import { ExpenseCard } from "@/components/expenses/ExpenseCard";
import { SettlementList } from "@/components/expenses/SettlementCard";
import { AddExpenseDialog } from "@/components/expenses/AddExpenseDialog";
import { ExpenseFilters, FilterType, SortType, GroupType } from "@/components/expenses/ExpenseFilters";
import { DeleteExpenseDialog } from "@/components/expenses/DeleteExpenseDialog";
import { PaywallOverlay } from "@/components/premium/PaywallOverlay";

const MAX_FREE_EXPENSES = 3;

interface Expense {
  id: string;
  description: string;
  amount: number;
  currency: string;
  category: string;
  paid_by: string;
  paid_by_participant_id: string | null;
  created_at: string;
  expense_date: string | null;
  is_planned?: boolean;
  deleted_at?: string | null;
  deleted_by?: string | null;
  deletion_reason?: string | null;
}

interface ExpenseShare {
  id: string;
  expense_id: string;
  participant_id: string;
  amount: number;
  is_paid: boolean;
}

const EventExpenses = ({ embedded = false }: { embedded?: boolean } = {}) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { event, participants, isLoading: eventLoading, errorKind, refetch } = useEvent(slug);
  const { isPremium: userIsPremium } = usePremium();
  const isPremium = userIsPremium || event?.creator_is_premium || false;
  const fmt = useExpenseFormat(event?.currency || "EUR");
  const { permissions, currentParticipant } = useParticipantPermissions(event, participants);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseShares, setExpenseShares] = useState<ExpenseShare[]>([]);
  const [loadedEvent, setLoadedEvent] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(true);
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [filter, setFilter] = useState<FilterType>("all");
  const [sort, setSort] = useState<SortType>("date-desc");
  const [groupBy, setGroupBy] = useState<GroupType>("none");
  const [filterByPerson, setFilterByPerson] = useState<string>("all");
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [showDeleted, setShowDeleted] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  // Calculate if user can add more expenses
  const actualExpenseCount = useMemo(() => {
    return expenses.filter(e => !e.is_planned && !e.deleted_at).length;
  }, [expenses]);

  const canAddExpense = permissions.can_add_expenses && (isPremium || actualExpenseCount < MAX_FREE_EXPENSES);

  // Fetch expenses and shares via edge function (no auth required)
  useEffect(() => {
    let active = true;
    const fetchExpenses = async () => {
      if (!event?.id) return;

      setIsLoadingExpenses(true);
      setFailed(false);
      try {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-expenses?event_id=${event.id}`,
          {
            method: "GET",
            headers: await edgeHeaders({ "Content-Type": "application/json" }),
          }
        );

        if (!response.ok) throw new Error("Failed to fetch expenses");
        const result = await response.json();

        if (!active) return;
        if (!Array.isArray(result.expenses) || (result.expenses.length > 0 && !Array.isArray(result.shares)) || !Array.isArray(result.activities)) {
          throw new Error("Incomplete expenses");
        }
        const expensesData = result.expenses;
        const sharesData = (result.shares || []).map((s: Omit<ExpenseShare, 'amount'> & { amount: number | string }) => ({
          id: s.id,
          expense_id: s.expense_id,
          participant_id: s.participant_id,
          amount: Number(s.amount),
          is_paid: s.is_paid || false,
        }));
        setExpenseShares(sharesData);

        const activitiesData = result.activities || [];
        const mappedExpenses: Expense[] = (expensesData || []).map((exp) => {
          const paidByParticipant = participants.find((p) => p.id === exp.paid_by_participant_id);
          return {
            id: exp.id,
            description: exp.description,
            amount: Number(exp.amount),
            currency: exp.currency,
            category: exp.category || 'other',
            paid_by: paidByParticipant?.name || t("expenses.unknown"),
            paid_by_participant_id: exp.paid_by_participant_id,
            created_at: exp.created_at,
            expense_date: exp.expense_date,
            is_planned: false,
            deleted_at: exp.deleted_at,
            deleted_by: exp.deleted_by,
            deletion_reason: exp.deletion_reason,
          };
        });

        const plannedExpenses: Expense[] = (activitiesData || [])
          .filter((act) => act.estimated_cost && act.estimated_cost > 0)
          .map((act) => ({
            id: `planned-${act.id}`,
            description: act.title,
            amount: Number(act.estimated_cost!),
            currency: act.currency || "EUR",
            category: mapActivityCategoryToExpense(act.category),
            paid_by: t("expenses.planned"),
            paid_by_participant_id: null,
            created_at: new Date().toISOString(),
            expense_date: act.day_date,
            is_planned: true,
          }));

        setExpenses([...mappedExpenses, ...plannedExpenses]);
        setLoadedEvent(event.id);
      } catch (err) {
        if (!active) return;
        setFailed(true);
        console.error("Error fetching expenses:", err);
        toast({
          title: t("common.error"),
          description: t("expenses.loadError"),
          variant: "destructive",
        });
      } finally {
        if (active) setIsLoadingExpenses(false);
      }
    };

    void fetchExpenses();
    return () => { active = false; };
  }, [event?.id, participants, t, attempt]);

  const mapActivityCategoryToExpense = (activityCategory: string | null): string => {
    const mapping: Record<string, string> = {
      activity: "activities",
      food: "food",
      transport: "transport",
      accommodation: "accommodation",
      party: "drinks",
      sightseeing: "activities",
      relaxation: "activities",
      other: "other",
    };
    return mapping[activityCategory || "other"] || "other";
  };

  // Filter out deleted expenses unless showDeleted is enabled
  const activeExpenses = useMemo(() => {
    let filtered = showDeleted ? expenses : expenses.filter((e) => !e.deleted_at);
    // Non-organizers without full visibility only see their own expenses + planned
    if (!permissions.can_view_all_expenses) {
      filtered = filtered.filter(
        (e) => e.is_planned || (!!currentParticipant && e.paid_by_participant_id === currentParticipant.id)
      );
    }
    return filtered;
  }, [expenses, showDeleted, permissions.can_view_all_expenses, currentParticipant]);

  // Calculate totals (only from non-deleted expenses)
  const actualExpenses = useMemo(() => activeExpenses.filter((e) => !e.is_planned && !e.deleted_at), [activeExpenses]);
  const plannedExpenses = useMemo(() => activeExpenses.filter((e) => e.is_planned), [activeExpenses]);
  const totalActualExpenses = useMemo(
    () => actualExpenses.reduce((sum, e) => sum + e.amount, 0),
    [actualExpenses]
  );
  const totalPlannedExpenses = useMemo(
    () => plannedExpenses.reduce((sum, e) => sum + e.amount, 0),
    [plannedExpenses]
  );
  const totalExpenses = totalActualExpenses + totalPlannedExpenses;
  const perPerson = totalExpenses / Math.max(participants.length, 1);

  // Calculate balances based on expense_shares
  const balances = useMemo(() => {
    return participants.map((p) => {
      // What this person paid (sum of all expenses where they are the payer)
      const paid = actualExpenses
        .filter((e) => e.paid_by_participant_id === p.id && !e.deleted_at)
        .reduce((sum, e) => sum + e.amount, 0);

      // What this person owes (from expense_shares)
      // If there are shares for an expense, use those
      // Otherwise, assume equal split
      let owes = 0;

      actualExpenses.forEach((expense) => {
        if (expense.deleted_at) return;

        const sharesForExpense = expenseShares.filter((s) => s.expense_id === expense.id);

        if (sharesForExpense.length > 0) {
          // Use the actual share amounts
          const personShare = sharesForExpense.find((s) => s.participant_id === p.id);
          if (personShare) {
            owes += personShare.amount;
          }
        } else {
          // No shares defined, assume equal split among all participants
          owes += expense.amount / Math.max(participants.length, 1);
        }
      });

      const balance = paid - owes;
      return { ...p, paid, owes, balance };
    });
  }, [participants, actualExpenses, expenseShares]);

  // Calculate settlements
  const settlements = useMemo(() => {
    const debtors = balances.filter((b) => b.balance < -0.01).sort((a, b) => a.balance - b.balance);
    const creditors = balances.filter((b) => b.balance > 0.01).sort((a, b) => b.balance - a.balance);

    const result: { from: string; to: string; amount: number; fromBalance: typeof balances[0]; toBalance: typeof balances[0] }[] = [];
    let i = 0,
      j = 0;
    const debtorsCopy = debtors.map((d) => ({ ...d, remaining: Math.abs(d.balance) }));
    const creditorsCopy = creditors.map((c) => ({ ...c, remaining: c.balance }));

    while (i < debtorsCopy.length && j < creditorsCopy.length) {
      const amount = Math.min(debtorsCopy[i].remaining, creditorsCopy[j].remaining);
      if (amount > 0.01) {
        result.push({
          from: debtorsCopy[i].name,
          to: creditorsCopy[j].name,
          amount: Math.round(amount * 100) / 100,
          fromBalance: debtors[i],
          toBalance: creditors[j],
        });
      }
      debtorsCopy[i].remaining -= amount;
      creditorsCopy[j].remaining -= amount;
      if (debtorsCopy[i].remaining < 0.01) i++;
      if (creditorsCopy[j].remaining < 0.01) j++;
    }
    return result;
  }, [balances]);

  // Filtered and sorted expenses
  const filteredExpenses = useMemo(() => {
    let filtered = [...activeExpenses];

    // Filter by type
    if (filter === "paid") {
      filtered = filtered.filter((e) => !e.is_planned);
    } else if (filter === "planned") {
      filtered = filtered.filter((e) => e.is_planned);
    }

    // Filter by person
    if (filterByPerson !== "all") {
      filtered = filtered.filter((e) => e.paid_by_participant_id === filterByPerson);
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sort) {
        case "date-desc":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "date-asc":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "amount-desc":
          return b.amount - a.amount;
        case "amount-asc":
          return a.amount - b.amount;
        case "category":
          return a.category.localeCompare(b.category);
        default:
          return 0;
      }
    });

    return filtered;
  }, [activeExpenses, filter, sort, filterByPerson]);

  // Grouped expenses
  const groupedExpenses = useMemo(() => {
    if (groupBy === "none") return null;

    const groups: Record<string, { key: string; label: string; total: number; expenses: Expense[] }> = {};

    filteredExpenses.forEach((expense) => {
      let key: string;
      let label: string;

      switch (groupBy) {
        case "person":
          key = expense.paid_by_participant_id || "unknown";
          label = expense.paid_by;
          break;
        case "category":
          key = expense.category;
          label = t(`expenses.categories.${expense.category}`, {
            defaultValue: expense.category,
          });
          break;
        case "date": {
          const date = expense.expense_date || expense.created_at?.split("T")[0];
          key = date || "unknown";
          label = date
            ? new Date(date).toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })
            : t("expenses.unknown");
          break;
        }
        default:
          key = "all";
          label = "All";
      }

      if (!groups[key]) {
        groups[key] = { key, label, total: 0, expenses: [] };
      }
      groups[key].expenses.push(expense);
      groups[key].total += expense.amount;
    });

    return Object.values(groups).sort((a, b) => b.total - a.total);
  }, [filteredExpenses, groupBy, t]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const handleAddExpense = async (data: {
    description: string;
    amount: number;
    category: string;
    paid_by_participant_id: string;
    split_type: "equal" | "custom" | "percentage";
    splits?: { participant_id: string; amount: number }[];
  }) => {
    try {
      const { data: insertedExpense, error } = await supabase
        .from("expenses")
        .insert([
          {
            event_id: event!.id,
            description: data.description,
            amount: data.amount,
            currency: event!.currency || "EUR",
            category: data.category as TablesInsert<'expenses'>['category'],
            paid_by_participant_id: data.paid_by_participant_id,
            split_type: data.split_type,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      // Insert expense shares if provided
      if (data.splits && data.splits.length > 0 && insertedExpense) {
        const shares = data.splits.map((s) => ({
          expense_id: insertedExpense.id,
          participant_id: s.participant_id,
          amount: s.amount,
        }));

        const { error } = await supabase.from("expense_shares").insert(shares);
        if (error) {
          retry(value => value + 1);
          toast({ title: t("eventStudio.expenses.shareFailure"), variant: "destructive" });
          return;
        }
      }

      // Refresh expenses
      retry(value => value + 1);

      toast({ title: t("common.success"), description: t("expenses.added") });
    } catch (err) {
      console.error("Error adding expense:", err);
      toast({
        title: t("common.error"),
        description: t("expenses.addError"),
        variant: "destructive",
      });
      throw err;
    }
  };

  const handleDeleteClick = (expense: Expense) => {
    setExpenseToDelete(expense);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async (reason?: string) => {
    if (!expenseToDelete) return;

    try {
      const { data: userData } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("expenses")
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: userData?.user?.id || null,
          deletion_reason: reason || null,
        })
        .eq("id", expenseToDelete.id);

      if (error) throw error;

      setExpenses((prev) =>
        prev.map((e) =>
          e.id === expenseToDelete.id
            ? { ...e, deleted_at: new Date().toISOString(), deletion_reason: reason }
            : e
        )
      );
      toast({ title: t("common.success"), description: t("expenses.deleted") });
    } catch (err) {
      console.error("Error deleting expense:", err);
      toast({
        title: t("common.error"),
        description: t("expenses.deleteError"),
        variant: "destructive",
      });
    } finally {
      setDeleteDialogOpen(false);
      setExpenseToDelete(null);
    }
  };

  const handleRestoreExpense = async (expense: Expense) => {
    try {
      const { error } = await supabase
        .from("expenses")
        .update({
          deleted_at: null,
          deleted_by: null,
          deletion_reason: null,
        })
        .eq("id", expense.id);

      if (error) throw error;

      setExpenses((prev) =>
        prev.map((e) =>
          e.id === expense.id
            ? { ...e, deleted_at: null, deleted_by: null, deletion_reason: null }
            : e
        )
      );
      toast({ title: t("common.success"), description: t("expenses.restored") });
    } catch (err) {
      console.error("Error restoring expense:", err);
      toast({
        title: t("common.error"),
        description: t("expenses.restoreError"),
        variant: "destructive",
      });
    }
  };

  const fresh = loadedEvent === event?.id;
  const retryMessage = <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-2 p-4">
    <AlertCircle className="size-5" aria-hidden />
    {t(errorKind === "not_found" ? "expenses.notFound" : "expenses.loadError")}
    {errorKind !== "not_found" && <button type="button" className="event-filter"
      onClick={() => event ? retry(value => value + 1) : void refetch()}>{t("common.retry")}</button>}
  </div>;
  const header = !embedded && <header className="flex items-center gap-2 py-4">
    <button className="grid size-12 shrink-0 place-items-center rounded-full bg-muted"
      aria-label={t("common.back")} onClick={() => navigate(`/e/${slug}/dashboard`)}>
      <ArrowLeft className="size-5 rtl:rotate-180" />
    </button>
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <h1 className="text-xl font-semibold">{t("expenses.title")}</h1>
      <p className="text-sm text-muted-foreground">{event?.name}</p>
    </div>
  </header>;
  const layout = embedded ? "min-w-0" : "event-dashboard safe-top mx-auto max-w-5xl px-5 pb-[calc(2rem+env(safe-area-inset-bottom))]";
  if (eventLoading || !event || !fresh) {
    return <div className={layout}>
      {header}
      {eventLoading || (event && isLoadingExpenses) ? <div role="status" className="space-y-4">
        <span className="sr-only">{t("common.loading")}</span>
        {[0, 1, 2].map(n => <div key={n} className="h-24 rounded-[22px] bg-muted motion-safe:animate-pulse" />)}
      </div> : retryMessage}
    </div>;
  }

  const currency = event.currency || "EUR";
  const deletedCount = expenses.filter(e => e.deleted_at && !e.is_planned &&
    (permissions.can_view_all_expenses || (currentParticipant && e.paid_by_participant_id === currentParticipant.id))).length;
  // This version derives balances from each original split. It has no ledger
  // for partial settlements, so never present those estimates as amounts due.
  const comparable = actualExpenses.every(e => e.currency === currency && Number.isFinite(e.amount));
  const complete = permissions.can_view_all_expenses && !failed && comparable &&
    actualExpenses.every(e => participants.some(p => p.id === e.paid_by_participant_id) &&
      !expenseShares.some(share => share.expense_id === e.id && share.is_paid)) &&
    Math.abs(balances.reduce((sum, b) => sum + b.balance, 0)) < 0.005;

  return (
    <div className={layout}>
      {header}
      <div className="space-y-4">
          {failed && retryMessage}
          <StatsHero
            totalExpenses={totalExpenses}
            actualExpenses={totalActualExpenses}
            plannedExpenses={totalPlannedExpenses}
            perPerson={perPerson}
            participants={participants}
            currency={currency}
            canViewAll={permissions.can_view_all_expenses && comparable && plannedExpenses.every(e => e.currency === currency)}
            currentParticipantId={currentParticipant?.id}
            balances={complete && actualExpenses.length ? balances : undefined}
            transfers={complete ? settlements.length : undefined}
            action={permissions.can_add_expenses && (
              <EventAction onClick={() => canAddExpense ? setIsAddingExpense(true) : setShowPaywall(true)}>
                {canAddExpense ? <Plus aria-hidden className="size-5" /> : <Crown aria-hidden className="size-5" />}
                {t("expenses.addExpense")}
              </EventAction>
            )}
          />

          {permissions.can_view_all_expenses && comparable && actualExpenses.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <details className="event-card flex-auto px-4 open:basis-full">
                <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold">
                  {t("expenses.analytics")}
                </summary>
                <ExpenseCharts
                  expenses={activeExpenses.filter(e => !e.deleted_at)}
                  participants={participants}
                  currency={currency}
                  balances={complete ? balances : undefined}
                />
              </details>
              {complete && settlements.length > 0 && (
                <details className="event-card flex-auto px-4 open:basis-full">
                  <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold">
                    {t("expenses.settlements")} · {settlements.length}
                  </summary>
                  <div className="pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <p className="text-sm text-foreground/75">{t("expenses.settlementExplanation")}</p>
                    </div>
                    <SettlementList
                      settlements={settlements}
                      currency={currency}
                    />
                  </div>
                </details>
              )}
            </div>
          )}

          {/* Expense List */}
          <motion.section initial={false}>
            <div className="event-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-lg font-semibold">{t("expenses.allExpenses")}</h2>

                {/* Show deleted toggle */}
                {deletedCount > 0 && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="show-deleted"
                      checked={showDeleted}
                      onCheckedChange={setShowDeleted}
                    />
                    <Label htmlFor="show-deleted" className="text-sm text-muted-foreground cursor-pointer flex items-center gap-1">
                      {showDeleted ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      {showDeleted ? t("expenses.hideDeleted") : t("expenses.showDeleted")}
                      <span className="text-xs">({deletedCount})</span>
                    </Label>
                  </div>
                )}
              </div>

              <ExpenseFilters
                filter={filter}
                sort={sort}
                groupBy={groupBy}
                filterByPerson={filterByPerson}
                onFilterChange={setFilter}
                onSortChange={setSort}
                onGroupByChange={setGroupBy}
                onFilterByPersonChange={setFilterByPerson}
                participants={participants}
                counts={{
                  all: activeExpenses.length,
                  paid: activeExpenses.filter((e) => !e.is_planned).length,
                  planned: activeExpenses.filter((e) => e.is_planned).length,
                }}
              />

              {/* Grouped or flat view */}
              {groupBy !== "none" && groupedExpenses?.length ? (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {groupedExpenses.map((group) => (
                      <motion.div
                        key={group.key}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="border border-border/30 rounded-xl overflow-hidden"
                      >
                        <Collapsible
                          open={openGroups.has(group.key)}
                          onOpenChange={() => toggleGroup(group.key)}
                        >
                          <CollapsibleTrigger className="w-full p-4 flex flex-wrap items-center justify-between hover:bg-background/50 transition-colors">
                            <div className="flex flex-wrap items-center gap-3">
                              <motion.div
                                animate={{ rotate: openGroups.has(group.key) ? 0 : -90 }}
                                transition={{ duration: 0.2 }}
                              >
                                <ChevronDown className="w-4 h-4 text-muted-foreground" />
                              </motion.div>
                              <span className="font-medium">{group.label}</span>
                              <span className="text-sm text-muted-foreground">
                                ({group.expenses.length} {t("expenses.expenseCount", { count: group.expenses.length })})
                              </span>
                            </div>
                            <span className="font-semibold text-primary">
                              {fmt.money(group.total)}
                            </span>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="divide-y divide-border/30 border-t border-border/30">
                              {group.expenses.map((expense, index) => (
                                <ExpenseCard
                                  key={expense.id}
                                  expense={expense}
                                  index={index}
                                  onDelete={permissions.can_add_expenses && !expense.is_planned && !expense.deleted_at ? () => handleDeleteClick(expense) : undefined}
                                  onRestore={permissions.can_add_expenses && expense.deleted_at ? () => handleRestoreExpense(expense) : undefined}
                                  isDeleted={!!expense.deleted_at}
                                />
                              ))}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  <AnimatePresence mode="popLayout">
                    {filteredExpenses.length > 0 ? (
                      filteredExpenses.map((expense, index) => (
                        <ExpenseCard
                          key={expense.id}
                          expense={expense}
                          index={index}
                          onDelete={permissions.can_add_expenses && !expense.is_planned && !expense.deleted_at ? () => handleDeleteClick(expense) : undefined}
                          onRestore={permissions.can_add_expenses && expense.deleted_at ? () => handleRestoreExpense(expense) : undefined}
                          isDeleted={!!expense.deleted_at}
                        />
                      ))
                    ) : (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="py-12 text-center"
                      >
                        <Receipt className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                        <p className="text-muted-foreground">{t(activeExpenses.length ? "nativeExtra.expenses.noneFound" : "expenses.noExpenses")}</p>
                        {activeExpenses.length > 0 && <button className="event-filter mt-4" onClick={() => {
                          setFilter("all"); setFilterByPerson("all");
                        }}>{t("common.reset")}</button>}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.section>
        </div>

        {/* Add Expense Dialog */}
        <AddExpenseDialog
          open={permissions.can_add_expenses && isAddingExpense}
          onOpenChange={setIsAddingExpense}
          participants={participants}
          currency={currency}
          onAdd={handleAddExpense}
        />

        {/* Delete Expense Dialog */}
        <DeleteExpenseDialog
          open={permissions.can_add_expenses && deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          expense={expenseToDelete}
          onConfirm={handleDeleteConfirm}
        />

        {/* Premium Paywall Dialog */}
        {showPaywall && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
            <div className="max-w-md mx-4">
              <PaywallOverlay feature="expenses" />
              <Button
                variant="ghost"
                className="w-full mt-4"
                onClick={() => setShowPaywall(false)}
              >
                {t("common.close")}
              </Button>
            </div>
          </div>
        )}
    </div>
  );
};

export default EventExpenses;
