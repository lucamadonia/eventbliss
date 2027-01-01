import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  Plus,
  Play,
  Pause,
  Trash2,
  CalendarClock,
  Sparkles,
  Loader2,
  X,
  Save,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  useRecurringTemplates,
  useCreateRecurringTemplate,
  useToggleRecurringTemplate,
} from "@/hooks/expenses";
import { useHaptics } from "@/hooks/useHaptics";
import { computeShares } from "@/lib/expenses-v2/types";
import type { RecurringFrequency } from "@/lib/expenses-v2/types";
import { useExpenseFormat } from "./useExpenseFormat";

interface Participant {
  id: string;
  user_id?: string | null;
  name?: string;
}

interface RecurringPanelProps {
  canAdd: boolean;
  eventId: string;
  participants: Participant[];
  currency?: string;
  defaultPayerId?: string;
}

/** Reihenfolge der Häufigkeits-Kacheln — unabhängig von der Sprache. */
const FREQ_ORDER: RecurringFrequency[] = ["daily", "weekly", "biweekly", "monthly"];

const FREQ_EMOJI: Record<RecurringFrequency, string> = {
  daily: "🔁",
  weekly: "📅",
  biweekly: "↔️",
  monthly: "📆",
};

/**
 * RecurringPanel — list + create + toggle recurring expense templates.
 * Templates automatically materialize into real expenses on their
 * next_run_date via a (future) scheduled edge function.
 */
export function RecurringPanel({
  canAdd,
  eventId,
  participants,
  currency = "EUR",
  defaultPayerId,
}: RecurringPanelProps) {
  const { t } = useTranslation();
  const { data: templates = [], isLoading, isError, refetch } = useRecurringTemplates(eventId);
  const toggle = useToggleRecurringTemplate(eventId);
  const haptics = useHaptics();
  const [createOpen, setCreateOpen] = useState(false);

  const active = templates.filter((t) => t.is_active);
  const paused = templates.filter((t) => !t.is_active);

  return (
    <div className="space-y-5">
      {/* Header + create button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-violet-600 dark:text-violet-300" />
            {t("expenses.v2.recurring.title")}
          </h2>
        </div>
        {canAdd && <Button
          variant="outline"
          onClick={async () => {
            await haptics.medium();
            setCreateOpen(true);
          }}
          className="min-h-12 rounded-2xl"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          {t("expenses.v2.recurring.new")}
        </Button>}
      </div>

      {isError && <p role="alert">{t("expenses.loadError")} <button type="button" className="event-filter" onClick={() => void refetch()}>{t("common.retry")}</button></p>}
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-muted border border-border animate-pulse"
            />
          ))}
        </div>
      ) : templates.length === 0 ? (
        !isError && <p className="event-card p-4 text-sm">{t("expenses.v2.recurring.emptyTitle")}</p>
      ) : (
        <>
          {active.length > 0 && (
            <section>
              <div className="text-[10px] uppercase tracking-[0.25em] text-emerald-600 dark:text-emerald-300 font-bold mb-2 px-1">
                {t("expenses.v2.recurring.activeHeader", { n: active.length })}
              </div>
              <div className="space-y-2">
                {active.map((t) => (
                  <TemplateCard
                    canAdd={canAdd}
                    key={t.id}
                    template={t}
                    currency={currency}
                    onToggle={async () => {
                      await haptics.light();
                      toggle.mutate({ id: t.id, active: false });
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          {paused.length > 0 && (
            <section>
              <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-bold mb-2 px-1">
                {t("expenses.v2.recurring.pausedHeader", { n: paused.length })}
              </div>
              <div className="space-y-2">
                {paused.map((t) => (
                  <TemplateCard
                    canAdd={canAdd}
                    key={t.id}
                    template={t}
                    currency={currency}
                    paused
                    onToggle={async () => {
                      await haptics.light();
                      toggle.mutate({ id: t.id, active: true });
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {canAdd && <CreateRecurringSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        eventId={eventId}
        participants={participants}
        currency={currency}
        defaultPayerId={defaultPayerId}
      />}
    </div>
  );
}

// -----------------------------------------------------------------------------

function TemplateCard({
  canAdd,
  template: t,
  currency,
  paused,
  onToggle,
}: {
  canAdd: boolean;
  template: ReturnType<typeof useRecurringTemplates>["data"] extends Array<infer T>
    ? T
    : never;
  currency: string;
  paused?: boolean;
  onToggle: () => void;
}) {
  const { t: translate } = useTranslation();
  const fmt = useExpenseFormat(currency);
  const freqKey: RecurringFrequency = FREQ_ORDER.includes(t.frequency) ? t.frequency : "monthly";
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "event-card flex flex-wrap items-center gap-2 p-4",
        paused
          ? "bg-muted border-border"
          : "bg-card border-border",
      )}
    >
      <div
        className={cn(
          "w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border shrink-0",
          paused
            ? "bg-muted border-border"
            : "bg-muted border-border",
        )}
      >
        {t.emoji ?? <CalendarClock aria-hidden className="size-5" />}
      </div>
      <div className="min-w-0 flex-[1_1_10rem]">
        <div className="text-sm font-semibold text-foreground">{t.title}</div>
        <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground mt-1">
          <span>{translate(`expenses.v2.recurring.freq.${freqKey}`)}</span>
          <span className="text-muted-foreground/60">·</span>
          <span className="text-muted-foreground">
            {translate("expenses.v2.recurring.next", { date: fmt.shortDate(t.next_run_date) })}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="text-sm font-bold tabular-nums text-foreground">
          {fmt.money(t.amount, t.currency ?? currency)}
        </div>
        {canAdd && <button
          type="button"
          onClick={onToggle}
          className={cn(
            "size-12 rounded-full flex items-center justify-center border cursor-pointer transition-colors",
            paused
              ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25"
              : "bg-muted border-border text-muted-foreground hover:bg-white/[0.1]",
          )}
          aria-label={
            paused
              ? translate("expenses.v2.recurring.activate")
              : translate("expenses.v2.recurring.pause")
          }
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>}
      </div>
    </motion.div>
  );
}

// -----------------------------------------------------------------------------

// Create sheet
// -----------------------------------------------------------------------------

function CreateRecurringSheet({
  open,
  onClose,
  eventId,
  participants,
  currency,
  defaultPayerId,
}: {
  open: boolean;
  onClose: () => void;
  eventId: string;
  participants: Participant[];
  currency: string;
  defaultPayerId?: string;
}) {
  const { t } = useTranslation();
  const fmt = useExpenseFormat(currency);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [emoji, setEmoji] = useState<string>("🔁");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [nextRunDate, setNextRunDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  );
  const [payerId, setPayerId] = useState(defaultPayerId ?? participants[0]?.id ?? "");

  const create = useCreateRecurringTemplate();
  const haptics = useHaptics();

  const amountNum = parseFloat(amount.replace(",", ".") || "0") || 0;
  const canSave = title.trim().length > 0 && amountNum > 0 && payerId && nextRunDate;

  const handleSave = async () => {
    if (!canSave) return;
    const shares = computeShares(
      amountNum,
      participants.map((p) => p.id),
      { type: "equal" },
    );
    await haptics.medium();
    await create.mutateAsync({
      eventId,
      title: title.trim(),
      amount: amountNum,
      currency,
      emoji,
      splitConfig: { type: "equal" },
      payerConfig: [{ participant_id: payerId, amount: amountNum }],
      frequency,
      nextRunDate,
    });
    setTitle("");
    setAmount("");
    setEmoji("🔁");
    onClose();
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="bottom"
        className="bg-background border-t border-border text-foreground p-0 h-[80vh] max-h-[80vh] rounded-t-3xl flex flex-col"
      >
        <SheetTitle className="sr-only">{t("expenses.v2.recurring.sheetTitle")}</SheetTitle>

        <div className="flex items-center justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="px-5 py-3 flex items-center justify-between border-b border-border">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-muted hover:bg-white/[0.1] flex items-center justify-center cursor-pointer"
            aria-label={t("expenses.v2.common.close")}
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
          <h2 className="text-base font-bold text-foreground">
            {t("expenses.v2.recurring.newTemplate")}
          </h2>
          <Button
            onClick={handleSave}
            disabled={!canSave || create.isPending}
            size="sm"
            className="bg-primary text-primary-foreground disabled:opacity-40"
          >
            {create.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <Save className="w-3.5 h-3.5 mr-1" />
                {t("expenses.v2.common.save")}
              </>
            )}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {/* Title + emoji */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const picks = ["🔁", "🏠", "🛒", "☕", "🎬", "🚗", "💡", "📱", "🎵"];
                setEmoji(picks[(picks.indexOf(emoji) + 1) % picks.length]);
              }}
              className="w-12 h-12 rounded-2xl bg-muted border border-border flex items-center justify-center text-2xl cursor-pointer hover:border-violet-400/40"
              aria-label={t("expenses.v2.recurring.changeEmoji")}
            >
              {emoji}
            </button>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("expenses.v2.recurring.titlePlaceholder")}
              className="flex-1 h-12 bg-muted border-border text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Amount */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
              {t("expenses.amount")}
            </div>
            <div className="relative">
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
                placeholder={fmt.amountPlaceholder}
                className="w-full h-14 px-4 pr-10 rounded-2xl bg-muted border border-border text-foreground text-2xl font-bold placeholder:text-muted-foreground tabular-nums focus:outline-none focus:border-violet-400/40"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">
                {fmt.currencySymbol()}
              </span>
            </div>
          </div>

          {/* Frequency */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
              {t("expenses.v2.recurring.frequency")}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {FREQ_ORDER.map((f) => {
                const active = frequency === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFrequency(f)}
                    className={cn(
                      "h-11 px-3 rounded-xl border flex items-center gap-2 text-sm font-medium cursor-pointer transition-colors",
                      active
                        ? "bg-gradient-to-r from-violet-500/25 to-cyan-500/20 border-violet-400/50 text-foreground"
                        : "bg-muted border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{FREQ_EMOJI[f]}</span>
                    {t(`expenses.v2.recurring.freq.${f}`)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Next run */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
              {t("expenses.v2.recurring.startDate")}
            </div>
            <input
              type="date"
              value={nextRunDate}
              onChange={(e) => setNextRunDate(e.target.value)}
              min={new Date().toISOString().slice(0, 10)}
              className="w-full h-11 px-3 rounded-xl bg-muted border border-border text-foreground text-sm [color-scheme:light] dark:[color-scheme:dark]"
            />
          </div>

          {/* Payer */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
              {t("expenses.paidBy")}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {participants.map((p) => {
                const active = payerId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPayerId(p.id)}
                    className={cn(
                      "flex-shrink-0 h-11 px-4 rounded-full border text-sm font-medium cursor-pointer transition-colors flex items-center gap-2",
                      active
                        ? "bg-gradient-to-r from-violet-500/25 to-cyan-500/25 border-violet-400/50 text-foreground"
                        : "bg-muted border-border text-muted-foreground",
                    )}
                  >
                    <div
                      className={cn(
                        "w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center",
                        active ? "bg-foreground/15" : "bg-muted",
                      )}
                    >
                      {(p.name ?? "?").slice(0, 1).toUpperCase()}
                    </div>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-4 py-3 rounded-xl bg-violet-500/5 border border-violet-500/15">
            <p className="text-[11px] text-violet-600 dark:text-violet-300/80 leading-relaxed flex items-start gap-2">
              <Sparkles className="w-3 h-3 mt-0.5 flex-shrink-0" />
              <span>
                <strong>{t("expenses.v2.recurring.splitInfo", { n: participants.length })}</strong>{" "}
                {t("expenses.v2.recurring.splitInfoSoon")}
              </span>
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
