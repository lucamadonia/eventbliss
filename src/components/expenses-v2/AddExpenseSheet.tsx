import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X, Save, Loader2, Calendar, StickyNote, Receipt as ReceiptIcon,
  Mic, Sparkles, ArrowLeft, ArrowRight,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SplitConfigurator } from "./SplitConfigurator";
import { PayerSelector } from "./PayerSelector";
import { CategoryIcon } from "./CategoryIcon";
import { ReceiptAttach } from "./ReceiptAttach";
import { useExpenseFormat, useCategoryName } from "./useExpenseFormat";
import { useAddExpenseV2, useExpenseCategories, useReceiptUpload } from "@/hooks/expenses";
import { computeShares } from "@/lib/expenses-v2/types";
import type { SplitType, ReceiptOcrResult, PayerConfig } from "@/lib/expenses-v2/types";
import { useHaptics } from "@/hooks/useHaptics";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import {
  inferCategory,
  recallRecentSplit,
  rememberRecentSplit,
} from "@/lib/expenses-v2/intelligence";

interface Participant {
  id: string;
  name?: string;
}

interface AddExpenseSheetProps {
  open: boolean;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  eventId: string;
  participants: Participant[];
  currency?: string;
  defaultPayerId?: string;
  /** Start from a planned cost (schedule → "record as expense"); everything stays editable. */
  prefill?: { amount: number; description: string; date?: string };
}

/**
 * AddExpenseSheet — 3-snap-point bottom sheet:
 *  1) Quick (compact) — amount + title + primary payer (all you NEED)
 *  2) Detail — category, date, notes, receipt
 *  3) Split — the configurator
 *
 * Keyboard auto-focuses the amount field. Save enabled as soon as
 * amount > 0 and a description is present. Split defaults to equal
 * across all event participants.
 */
export function AddExpenseSheet({
  open,
  onClose,
  onCloseAutoFocus,
  eventId,
  participants,
  currency = "EUR",
  defaultPayerId,
  prefill,
}: AddExpenseSheetProps) {
  const { t } = useTranslation();
  const fmt = useExpenseFormat(currency);
  const categoryName = useCategoryName();
  const [amount, setAmount] = useState<string>("");
  const [description, setDescription] = useState("");
  const [payers, setPayers] = useState<PayerConfig[]>([]);
  const [multiPayer, setMultiPayer] = useState(false);
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [emoji, setEmoji] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState<SplitType>("equal");
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [shares, setShares] = useState<Array<{ participant_id: string; amount: number }>>([]);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [step, setStep] = useState<"amount" | "category" | "payer" | "split">("amount");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptOcr, setReceiptOcr] = useState<ReceiptOcrResult | null>(null);
  const [ocrScanning, setOcrScanning] = useState(false);
  const [categoryPickedManually, setCategoryPickedManually] = useState(false);
  const [suggestedCategoryId, setSuggestedCategoryId] = useState<string | null>(null);

  const addExpense = useAddExpenseV2();
  const receiptUpload = useReceiptUpload();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const voice = useVoiceInput();
  const keyboardInset = useKeyboardInset();
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  // Lift the focused field above the on-screen keyboard (the sheet is
  // position:fixed, so KeyboardResize alone doesn't reveal it).
  useEffect(() => {
    const body = scrollBodyRef.current;
    if (!body) return;
    let timer: ReturnType<typeof setTimeout>;
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) {
        clearTimeout(timer);
        timer = setTimeout(() => t.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" }), 180);
      }
    };
    body.addEventListener("focusin", onFocus);
    return () => {
      clearTimeout(timer);
      body.removeEventListener("focusin", onFocus);
    };
  }, [open, reduced]);
  const { data: categories = [] } = useExpenseCategories(eventId);

  // Reset only when the sheet transitions closed → open. Deliberately NOT
  // dependent on `participants` (a fresh inline array each parent render would
  // otherwise wipe the form while the user is typing).
  const prevOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    setAmount(prefill ? String(prefill.amount) : "");
    setDescription(prefill?.description ?? "");
    setPayers(defaultPayerId ? [] : []); // seeded below once amount is known
    setMultiPayer(false);
    const firstPayer = defaultPayerId ?? (participants[0]?.id ?? "");
    setPayers(firstPayer ? [{ participant_id: firstPayer, amount: 0 }] : []);
    setDate(prefill?.date ?? new Date().toISOString().slice(0, 10));
    setNotes("");
    setCategoryId(null);
    setEmoji(null);
    const recent = recallRecentSplit(eventId);
    const validExcludes = recent
      ? recent.excludeParticipantIds.filter((id) => participants.some((p) => p.id === id))
      : [];
    setSplitMode(recent?.mode ?? "equal");
    setExcludedIds(validExcludes);
    setWeights({});
    setStep("amount");
    setShares([]);
    setReceiptFile(null);
    setReceiptPreview(null);
    setReceiptOcr(null);
    setOcrScanning(false);
    setCategoryPickedManually(false);
    setSuggestedCategoryId(null);
    voice.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Pipe voice transcript into description (append final chunks only).
  const lastTranscriptRef = useRef<string>("");
  useEffect(() => {
    if (!voice.transcript) return;
    if (voice.transcript === lastTranscriptRef.current) return;
    const delta = voice.transcript.slice(lastTranscriptRef.current.length).trim();
    if (!delta) return;
    setDescription((prev) => (prev ? prev + " " + delta : delta));
    lastTranscriptRef.current = voice.transcript;
  }, [voice.transcript]);

  // Category inference — kicks in after the user typed > 2 chars, and
  // only if they haven't picked a category themselves yet.
  useEffect(() => {
    if (categoryPickedManually) return;
    if (description.trim().length < 3) {
      setSuggestedCategoryId(null);
      return;
    }
    const guess = inferCategory(description, categories);
    setSuggestedCategoryId(guess?.id ?? null);
  }, [description, categories, categoryPickedManually]);

  const acceptSuggestion = () => {
    if (!suggestedCategoryId) return;
    const c = categories.find((x) => x.id === suggestedCategoryId);
    if (!c) return;
    setCategoryId(c.id);
    setEmoji(c.emoji ?? null);
    setCategoryPickedManually(true);
    setSuggestedCategoryId(null);
    void haptics.light();
  };

  // Kick off receipt upload + OCR as soon as a file is picked so the UX feels snappy
  useEffect(() => {
    if (!receiptFile) {
      setReceiptPreview(null);
      return;
    }
    setReceiptPreview(URL.createObjectURL(receiptFile));
    (async () => {
      setOcrScanning(true);
      try {
        const res = await receiptUpload.mutateAsync({
          eventId,
          file: receiptFile,
          dispatchOcr: true,
        });
        if (res.ocr) {
          setReceiptOcr(res.ocr);
          void haptics.success();
        }
      } catch {
        // handled by toast in hook
      } finally {
        setOcrScanning(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptFile, eventId]);

  const applyOcr = (ocr: ReceiptOcrResult) => {
    if (ocr.total != null) setAmount(fmt.toInput(ocr.total));
    if (ocr.merchant && !description) {
      setDescription(ocr.merchant);
      lastTranscriptRef.current = ocr.merchant;
    }
    if (ocr.date) setDate(ocr.date.slice(0, 10));
    // Best-effort category guess from merchant name, but never override a manual pick
    if (!categoryPickedManually && ocr.merchant) {
      const guess = inferCategory(ocr.merchant, categories);
      if (guess) {
        setCategoryId(guess.id);
        setEmoji(guess.emoji ?? null);
        setCategoryPickedManually(true);
        setSuggestedCategoryId(null);
      }
    }
    void haptics.medium();
  };

  // Keep shares in sync with amount in equal mode, respecting exclusions.
  const amountNum = useMemo(() => parseFloat(amount.replace(",", ".") || "0") || 0, [amount]);
  useEffect(() => {
    if (splitMode === "equal") {
      setShares(
        computeShares(
          amountNum,
          participants.map((p) => p.id),
          { type: "equal", exclude: excludedIds },
        ),
      );
    }
  }, [amountNum, splitMode, participants, excludedIds]);

  // Single payer always covers the full amount.
  useEffect(() => {
    if (!multiPayer) {
      setPayers((prev) =>
        prev.length ? [{ participant_id: prev[0].participant_id, amount: amountNum }] : prev,
      );
    }
  }, [amountNum, multiPayer]);

  const payerSum = payers.reduce((s, p) => s + p.amount, 0);
  const payersValid = payers.length > 0 && Math.abs(payerSum - amountNum) < 0.01;
  const canSave = amountNum > 0 && description.trim().length > 0 && payersValid;
  const sumShares = shares.reduce((s, x) => s + x.amount, 0);
  const splitValid = Math.abs(sumShares - amountNum) < 0.01;
  const steps = ["amount", "category", "payer", "split"] as const;
  const stepIndex = steps.indexOf(step);
  const goToStep = (next: typeof step) => {
    setStep(next);
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    void haptics.light();
  };

  const handleSave = async () => {
    if (!canSave || !splitValid) return;
    await addExpense.mutateAsync({
      eventId,
      amount: amountNum,
      currency,
      description: description.trim(),
      expenseDate: date,
      notes: notes.trim() || undefined,
      categoryId,
      emoji,
      splitType: splitMode,
      splitMeta: splitMode === "shares" ? { weights } : null,
      payers,
      shares,
      createdVia: voice.transcript ? "voice" : "manual",
    });
    // Remember the split shape for next time in this event. Derive the
    // up-to-date exclude set from the final shares (user may have
    // toggled avatars inside SplitConfigurator after the initial recall).
    const finalShareIds = new Set(shares.map((s) => s.participant_id));
    const currentExcluded = participants.filter((p) => !finalShareIds.has(p.id)).map((p) => p.id);
    rememberRecentSplit(eventId, { mode: splitMode, excludeParticipantIds: currentExcluded });
    onClose();
  };

  const toggleVoice = async () => {
    await haptics.light();
    if (voice.isListening) voice.stop();
    else voice.start({ lang: fmt.speechLocale });
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      {/* [&>button]:hidden hides Radix's built-in close X (a direct child). */}
      <SheetContent
        side="bottom"
        onCloseAutoFocus={onCloseAutoFocus}
        className="event-sheet bg-card text-card-foreground gap-0 border-border p-0 h-[92dvh] w-full max-w-full rounded-t-3xl flex flex-col [&>button]:!hidden"
      >
        <SheetTitle className="sr-only">{t("expenses.v2.add.srTitle")}</SheetTitle>

        {/* Drag handle */}
        <div className="flex items-center justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="px-5 py-3 flex items-center justify-between border-b border-border">
          <button
            onClick={onClose}
            className="size-[48px] shrink-0 rounded-full bg-muted hover:bg-white/[0.1] flex items-center justify-center cursor-pointer transition-colors"
            aria-label={t("expenses.v2.common.close")}
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="flex-1 text-center">
            <h2 className="text-base font-bold text-foreground">{t("expenses.v2.add.title")}</h2>
          </div>
          <span className="w-[48px] shrink-0" aria-hidden="true" />
        </div>

        <div className="flex gap-1.5 px-5 pt-3" aria-label={t("expenses.v2.add.stepProgress", "Schritt {{step}} von 4", { step: stepIndex + 1 })}>
          {steps.map((item, index) => (
            <span key={item} className={cn("h-1.5 flex-1 rounded-full", index <= stepIndex ? "bg-violet-500" : "bg-muted")} />
          ))}
        </div>

        {/* Scrollable content — padded by the keyboard height so focused
            fields (amount, description, notes) scroll above the keyboard. */}
        <div
          ref={scrollBodyRef}
          className="min-h-[120px] flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain [touch-action:pan-y]"
          style={{
            scrollPaddingTop: 16,
            ...(keyboardInset ? { paddingBottom: keyboardInset + 24 } : {}),
          }}
        >
          {/* 1) Quick — amount + title */}
          {step !== "split" && <div className="px-5 py-6">
            {step === "amount" && <>
            {/* Big amount input */}
            <div className="flex min-h-[28vh] flex-col justify-center sm:min-h-[22rem]">
              <div className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {t("expenses.amount")}
              </div>
              <div className="relative flex min-h-[168px] w-full flex-col items-center justify-center rounded-[28px] border border-border bg-muted px-4 py-[40px] focus-within:ring-2 focus-within:ring-ring [container-type:inline-size]">
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
                  placeholder={fmt.amountPlaceholder}
                  className="expense-amount-input h-[1.4em] min-w-0 w-full bg-transparent text-center font-semibold leading-none tracking-tight text-foreground outline-none placeholder:text-foreground/70 tabular-nums"
                  style={{ fontSize: `clamp(1rem, ${125 / Math.max(4, amount.length)}cqw, 4rem)` }}
                  aria-label={t("expenses.amount")}
                />
                <span className="pointer-events-none absolute end-4 top-2 text-sm font-semibold text-muted-foreground">
                  {fmt.currencySymbol()}
                </span>
              </div>
            </div>

            </>}

            {step === "category" && <>
            {/* Description with optional voice input */}
            <div className="relative">
              <input
                type="text"
                aria-label={t("expenses.v2.add.descriptionPlaceholder")}
                value={description + (voice.interim ? ` ${voice.interim}` : "")}
                onChange={(e) => {
                  setDescription(e.target.value);
                  lastTranscriptRef.current = e.target.value;
                }}
                placeholder={
                  voice.isListening
                    ? t("expenses.v2.add.listening")
                    : t("expenses.v2.add.descriptionPlaceholder")
                }
                className={cn(
                  "w-full h-12 ps-4 pe-12 rounded-2xl bg-muted border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none transition-colors",
                  voice.isListening
                    ? "border-violet-400/60 bg-violet-500/10"
                    : "border-border focus:border-violet-400/40",
                )}
              />
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={
                    voice.isListening
                      ? t("expenses.v2.add.voiceStop")
                      : t("expenses.v2.add.voiceStart")
                  }
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 end-0 size-[48px] rounded-full flex items-center justify-center cursor-pointer transition-colors",
                    voice.isListening
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-white/[0.12]",
                  )}
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
            </div>
            {voice.error && (
              <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-300">{voice.error}</p>
            )}

            {/* Smart category suggestion */}
            <AnimatePresence>
              {suggestedCategoryId && !categoryPickedManually && (() => {
                const c = categories.find((x) => x.id === suggestedCategoryId);
                if (!c) return null;
                return (
                  <motion.button
                    key={c.id}
                    type="button"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    onClick={acceptSuggestion}
                    className="mt-2 w-full min-h-12 flex-wrap rounded-2xl bg-muted border border-violet-400/30 flex items-center gap-2 px-3 text-xs text-violet-700 dark:text-violet-100 hover:border-violet-400/60 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300" />
                    <span className="opacity-80">{t("expenses.v2.add.suggestion")}</span>
                    <CategoryIcon category={c} size="row" className="!w-5 !h-5" />
                    <span className="font-semibold">{categoryName(c.name)}</span>
                    <span className="ms-auto text-[10px] uppercase tracking-widest text-violet-600 dark:text-violet-300/80">
                      {t("expenses.v2.add.tapToApply")}
                    </span>
                  </motion.button>
                );
              })()}
            </AnimatePresence>

            {/* Category picker — always visible image-tile grid */}
            <div className="mt-4">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">
                {t("expenses.category")}
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(5rem,100%),1fr))] gap-2">
                {categories.map((c) => {
                  const active = categoryId === c.id;
                  return (
                    <motion.button
                      key={c.id}
                      type="button"
                      aria-pressed={active}
                      whileTap={reduced ? undefined : { scale: 0.98 }}
                      onClick={() => {
                        setCategoryId(active ? null : c.id);
                        setEmoji(active ? null : c.emoji ?? null);
                        setCategoryPickedManually(true);
                        setSuggestedCategoryId(null);
                        void haptics.select();
                      }}
                      className={cn(
                        "relative flex flex-col items-center gap-1 rounded-2xl border p-2 cursor-pointer transition-colors",
                        active
                          ? "bg-primary/10 border-primary"
                          : "bg-muted border-border hover:border-violet-400/30",
                      )}
                    >
                      {active && !reduced && (
                        <motion.span
                          layoutId="add-expense-cat-glow"
                          className="absolute inset-0 rounded-2xl ring-2 ring-violet-400/60 -z-0"
                        />
                      )}
                      <CategoryIcon category={c} size="tile" selected={active} className="w-12 h-12 relative z-10" />
                      <span className="relative z-10 text-[10px] font-medium text-foreground/90 text-center leading-tight max-w-full break-words">
                        {categoryName(c.name)}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            </>}

            {step === "payer" && <>
            {/* Payer selector (single / multi) */}
              <PayerSelector
                participants={participants}
                amount={amountNum}
                currency={currency}
                value={payers}
                onChange={setPayers}
                multi={multiPayer}
                onMultiChange={setMultiPayer}
              />
            </>}
          </div>}

          {/* 2) Detail — expand */}
          <AnimatePresence initial={false}>
            {step === "split" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="px-5 pb-4 space-y-4"
              >
                <details className="rounded-2xl border border-border bg-muted/30 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-foreground">
                    {t("expenses.v2.add.showDetails", "Weitere Angaben (optional)")}
                  </summary>
                  <div className="mt-4 space-y-4">
                {/* Date */}
                <div>
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    <Calendar className="h-4 w-4" /> {t("expenses.v2.common.date")}
                  </div>
                  <div className="expense-date-shell flex h-16 min-w-0 w-full max-w-full items-center overflow-hidden rounded-2xl border border-border bg-card px-4 focus-within:border-violet-400/70 focus-within:ring-2 focus-within:ring-violet-400/20">
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      aria-label={t("expenses.v2.common.date")}
                      className="expense-date-input block h-full min-w-0 w-full max-w-full flex-1 bg-transparent text-center text-xl font-semibold tabular-nums text-foreground [color-scheme:light] focus:outline-none dark:[color-scheme:dark]"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                    <StickyNote className="w-3 h-3" /> {t("expenses.v2.add.noteOptional")}
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder={t("expenses.v2.add.notePlaceholder")}
                    aria-label={t("expenses.v2.add.noteOptional")}
                    className="event-field py-2"
                  />
                </div>

                {/* Receipt + OCR */}
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                    <ReceiptIcon className="w-3 h-3" /> {t("expenses.v2.add.receiptOptional")}
                  </div>
                  <ReceiptAttach
                    onFile={setReceiptFile}
                    onOcr={applyOcr}
                    previewUrl={receiptPreview}
                    ocr={receiptOcr}
                    isScanning={ocrScanning}
                    compact
                  />
                </div>
                  </div>
                </details>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 3) Split */}
          <AnimatePresence initial={false}>
            {step === "split" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="px-5 pb-4"
              >
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">
                  {t("expenses.splitTitle")}
                </div>
                <SplitConfigurator
                  amount={amountNum}
                  currency={currency}
                  participants={participants}
                  value={shares}
                  onChange={setShares}
                  mode={splitMode}
                  onModeChange={setSplitMode}
                  weights={weights}
                  onWeightsChange={setWeights}
                />
              </motion.div>
            )}
          </AnimatePresence>

        </div>

        <div className="flex shrink-0 flex-wrap gap-2 border-t border-border bg-card px-5 py-3">
          {stepIndex > 0 && (
            <Button type="button" variant="outline" className="h-auto min-h-12 flex-auto whitespace-normal rounded-2xl" onClick={() => goToStep(steps[stepIndex - 1])}>
              <ArrowLeft className="size-4 rtl:rotate-180" />
              {t("expenses.v2.add.back", "Zurück")}
            </Button>
          )}
          {step !== "split" ? (
            <Button
              type="button"
              className="event-action h-auto flex-auto whitespace-normal"
              disabled={step === "amount" ? amountNum <= 0 : step === "category" ? !description.trim() || (categories.length > 0 && !categoryId) : !payersValid}
              onClick={() => goToStep(steps[stepIndex + 1])}
            >
              {t("expenses.v2.add.next", "Weiter")}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Button>
          ) : (
            <Button type="button" className="event-action h-auto flex-auto whitespace-normal" onClick={handleSave} disabled={!canSave || !splitValid || addExpense.isPending}>
              {addExpense.isPending ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t("expenses.v2.common.save")}
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
