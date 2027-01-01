import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, Loader2, ScanLine } from "lucide-react";
import { toast } from "sonner";
import type { useHaptics } from "@/hooks/useHaptics";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { ReceiptAttach } from "@/components/expenses-v2/ReceiptAttach";
import { useReceiptUpload } from "@/hooks/expenses/useExpenseExtras";
import type { ReceiptOcrResult } from "@/lib/expenses-v2/types";
import { takePhoto } from "@/lib/camera";
import { isNative } from "@/lib/platform";

type CategoryKey = "transport" | "accommodation" | "activities" | "food" | "drinks" | "gifts" | "other";

// Heuristic category suggestion from OCR (no AI): match merchant + line items
// against keyword buckets. Falls back to "activities" (the form default).
const CATEGORY_KEYWORDS: Record<Exclude<CategoryKey, "other">, string[]> = {
  food: ["restaurant", "pizz", "burger", "kebab", "sushi", "caf\u00E9", "cafe", "bistro", "food", "b\u00E4ckerei", "bakery", "diner", "grill", "ristorante", "trattoria", "mcdonald", "imbiss", "lebensmittel", "supermarkt", "rewe", "edeka", "aldi", "lidl", "spar", "carrefour", "mercadona"],
  drinks: ["bar", "pub", "club", "beer", "bier", "wine", "vino", "cocktail", "brauerei", "brewery", "getr\u00E4nke", "drinks", "lounge", "kneipe"],
  accommodation: ["hotel", "hostel", "airbnb", "booking", "pension", "apartment", "resort", "\u00FCbernachtung", "zimmer", "lodge", "motel"],
  transport: ["taxi", "uber", "bolt", "bahn", "train", "flug", "flight", "airline", "ryanair", "easyjet", "lufthansa", "tank", "fuel", "shell", "aral", "esso", "benzin", "parking", "parkhaus", "metro", "bus", "transfer", "mietwagen", "rental"],
  activities: ["ticket", "escape", "tour", "museum", "kart", "paintball", "bowling", "eintritt", "event", "show", "experience", "aktivit\u00E4t", "rafting", "spa", "golf", "boat", "boot"],
  gifts: ["gift", "geschenk", "blumen", "flower", "souvenir"],
};

function suggestCategory(ocr: ReceiptOcrResult | null): CategoryKey {
  if (!ocr) return "activities";
  const hay = [ocr.merchant ?? "", ...(ocr.line_items ?? []).map((li) => li.label)]
    .join(" ")
    .toLowerCase();
  if (!hay.trim()) return "activities";
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((w) => hay.includes(w))) return cat as CategoryKey;
  }
  return "other";
}

// Convert a Capacitor camera webPath (or any fetchable URI) into a File for upload.
async function uriToFile(uri: string): Promise<File> {
  const res = await fetch(uri);
  const blob = await res.blob();
  const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
  return new File([blob], `receipt-${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" });
}

interface AddExpenseModalProps {
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  haptics: ReturnType<typeof useHaptics>;
  eventId: string;
  eventCurrency: string;
  participants: { id: string; name: string }[];
  onSaved: () => void;
}

export function AddExpenseModal({ eventCurrency, onClose, onCloseAutoFocus, haptics, eventId, participants, onSaved }: AddExpenseModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(eventCurrency);
  const fmt = useExpenseFormat(currency);
  const reduced = useReducedMotion();
  const [expenseDate, setExpenseDate] = useState("");
  const [category, setCategory] = useState<CategoryKey>("activities");
  const [paidBy, setPaidBy] = useState(participants[0]?.id || "");
  const [split, setSplit] = useState<"equal" | "custom">("equal");
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);

  // Receipt scanner state
  const receiptUpload = useReceiptUpload();
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [ocr, setOcr] = useState<ReceiptOcrResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [storagePath, setStoragePath] = useState<string | null>(null);
  // Per-participant amounts for custom split (string inputs in major units)
  const [customShares, setCustomShares] = useState<Record<string, string>>({});

  // Upload + OCR a chosen/captured receipt image
  const runScan = async (file: File | null) => {
    if (!file) {
      setReceiptPreview(null);
      setOcr(null);
      setStoragePath(null);
      return;
    }
    setReceiptPreview(URL.createObjectURL(file));
    setScanning(true);
    try {
      const { storagePath: path, ocr: result } = await receiptUpload.mutateAsync({
        eventId,
        file,
        dispatchOcr: true,
      });
      setStoragePath(path);
      setOcr(result);
      if (result) applyOcr(result);
    } catch {
      // upload/OCR errors surface via the hook's toast; keep manual entry usable
    } finally {
      setScanning(false);
    }
  };

  // Native (iOS/Android): use the Capacitor camera (camera/gallery prompt)
  const captureNative = async () => {
    await haptics.medium();
    const uri = await takePhoto();
    if (!uri) return;
    try {
      const file = await uriToFile(uri);
      await runScan(file);
    } catch {
      /* ignore — manual entry remains */
    }
  };

  // Pre-fill the form from an OCR result (all fields stay editable)
  const applyOcr = (r: ReceiptOcrResult) => {
    if (r.merchant) setTitle((prev) => prev || r.merchant!);
    if (r.total != null) setAmount(String(r.total));
    if (r.currency) setCurrency(r.currency);
    if (r.date) setExpenseDate(r.date);
    setCategory(suggestCategory(r));
    haptics.light();
  };

  const categoryOptions: { key: CategoryKey; label: string }[] = [
    { key: "transport",     label: t("nativeExtra.expenses.cat.transport", "Transport") },
    { key: "accommodation", label: t("nativeExtra.expenses.cat.accommodation", "Unterkunft") },
    { key: "activities",    label: t("nativeExtra.expenses.cat.activities", "Aktivitäten") },
    { key: "food",          label: t("nativeExtra.expenses.cat.food", "Essen") },
    { key: "drinks",        label: t("nativeExtra.expenses.cat.drinks", "Getränke") },
    { key: "gifts",         label: t("nativeExtra.expenses.cat.gifts", "Geschenke") },
    { key: "other",         label: t("nativeExtra.expenses.cat.other", "Sonstiges") },
  ];

  const handleSubmit = async () => {
    if (saving || !title.trim() || !amount.trim() || !paidBy) return;
    setSaving(true);

    const amountNum = parseFloat(amount.replace(",", "."));
    if (isNaN(amountNum) || amountNum <= 0) { setSaving(false); return; }

    // If no paidBy selected, try to get current user's participant
    let paidById = paidBy;
    if (!paidById) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: myP } = await supabase
          .from("participants").select("id").eq("event_id", eventId)
          .eq("user_id", user.id).single();
        if (myP) paidById = myP.id;
      }
    }

    const hasReceipt = !!ocr || !!storagePath;
    const receiptJson = hasReceipt ? { ...(ocr ?? {}), _storage_path: storagePath } : null;

    // Insert expense
    const { data: newExpense, error } = await supabase.from("expenses").insert({
      event_id: eventId,
      description: title.trim(),
      amount: amountNum,
      category,
      paid_by_participant_id: paidById || null,
      split_type: split,
      currency: currency || "EUR",
      expense_date: expenseDate || null,
      created_via: hasReceipt ? "camera" : "manual",
      receipt_ocr_json: receiptJson,
    }).select("id").single();

    // Create shares
    if (error || !newExpense) {
      setSaving(false);
      toast.error(t("expenses.addError"));
      return;
    }
    if (participants.length > 0) {
      let shares: { expense_id: string; participant_id: string; amount: number; is_paid: boolean }[];
      if (split === "custom") {
        shares = participants.map(p => ({
          expense_id: newExpense.id,
          participant_id: p.id,
          amount: Math.round((parseFloat((customShares[p.id] ?? "").replace(",", ".")) || 0) * 100) / 100,
          is_paid: false,
        })).filter(s => s.amount > 0);
      } else {
        const shareAmount = amountNum / participants.length;
        shares = participants.map(p => ({
          expense_id: newExpense.id,
          participant_id: p.id,
          amount: Math.round(shareAmount * 100) / 100,
          is_paid: false,
        }));
      }
      if (shares.length > 0) {
        const { error: splitError } = await supabase.from("expense_shares").insert(shares);
        if (splitError) {
          setSaving(false);
          onSaved();
          onClose();
          toast.error(t("eventStudio.expenses.shareFailure"));
          return;
        }
      }
    }

    setSaving(false);
    haptics.heavy();
    onSaved();
    onClose();
  };

  return (
    <Sheet open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <SheetContent side="bottom" onCloseAutoFocus={onCloseAutoFocus} className="event-sheet mx-auto max-w-xl rounded-t-3xl [overflow-wrap:anywhere]">
        <div className="flex flex-col gap-4">
          <SheetTitle className="pe-12">{t("nativeExtra.newExpense")}</SheetTitle>
          <div className="flex items-center gap-2" aria-label={t("nativeExtra.expenses.stepProgress", "Schritt {{step}} von 3", { step: step + 1 })}>
            {[0, 1, 2].map((index) => (
              <span key={index} className={cn("h-1.5 flex-1 rounded-full", index <= step ? "bg-violet-500" : "bg-muted")} />
            ))}
          </div>

          {step === 0 && <>
          {/* Receipt scanner */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.receipt.scanReceipt", "Beleg scannen")}
            </span>
            {receiptPreview || scanning ? (
              <ReceiptAttach
                previewUrl={receiptPreview}
                ocr={ocr}
                isScanning={scanning}
                onOcr={applyOcr}
                onFile={runScan}
                compact
              />
            ) : isNative() ? (
              <motion.button
                type="button"
                whileTap={reduced ? undefined : { scale: .98 }}
                onClick={captureNative}
                className="h-14 rounded-2xl bg-gradient-to-br from-violet-500/15 to-cyan-500/10 border border-violet-400/25 flex items-center justify-center gap-2"
              >
                <ScanLine className="w-4 h-4 text-violet-600 dark:text-violet-200" />
                <span className="text-sm font-semibold text-violet-700 dark:text-violet-100">
                  {t("nativeExtra.receipt.scanReceipt", "Beleg scannen")}
                </span>
              </motion.button>
            ) : (
              <ReceiptAttach onOcr={applyOcr} onFile={runScan} compact />
            )}
          </div>

          </>}

          {step === 1 && <>
          {/* Title */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.expenses.fieldTitle", "Titel")}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("nativeExtra.expenses.titlePlaceholder", "z.B. Escape Room Buchung")}
              className="min-h-12 rounded-2xl bg-muted/40 border border-border/50 px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </label>

          </>}

          {step === 0 && <>
          {/* Amount */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.expenses.amountLabel", "Betrag")} ({currency})
            </span>
            <div className="relative">
              <span className="absolute start-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-semibold">
                {fmt.currencySymbol()}
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={t("nativeExtra.expenses.amountPlaceholder", "0,00")}
                className="min-h-12 w-full rounded-2xl bg-muted/40 border border-border/50 ps-16 pe-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
              />
            </div>
          </label>

          </>}

          {step === 1 && <>
          {/* Category */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.expenses.categoryLabel", "Kategorie")}
            </span>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((opt) => (
                <button
                  key={opt.key}
                  aria-pressed={category === opt.key}
                  onClick={() => setCategory(opt.key)}
                  className={cn(
                    "flex min-h-12 items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold transition-all",
                    category === opt.key
                      ? "bg-primary/15 text-foreground ring-1 ring-foreground/50"
                      : "bg-muted/50 text-muted-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          </>}

          {step === 2 && <>
          {/* Paid by */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.expenses.paidBy", "Bezahlt von")}
            </span>
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="min-h-12 rounded-2xl bg-muted/40 border border-border/50 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 appearance-none"
            >
              {participants.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>

          {/* Split mode */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("nativeExtra.expenses.split", "Aufteilung")}
            </span>
            <div className="flex gap-2">
              {(["equal", "custom"] as const).map((mode) => (
                <button
                  key={mode}
                  aria-pressed={split === mode}
                  onClick={() => setSplit(mode)}
                  className={cn(
                    "min-h-12 flex-1 py-2 rounded-2xl text-xs font-semibold transition-all",
                    split === mode
                      ? "bg-primary/15 text-foreground ring-1 ring-foreground/50"
                      : "bg-muted/50 text-muted-foreground"
                  )}
                >
                  {mode === "equal" ? t("nativeExtra.expenses.splitEqual", "Gleichmäßig") : t("nativeExtra.expenses.splitCustom", "Individuell")}
                </button>
              ))}
            </div>

            {/* Custom split: per-participant amounts */}
            <AnimatePresence initial={false}>
              {split === "custom" && participants.length > 0 && (() => {
                const total = parseFloat(amount.replace(",", ".")) || 0;
                const equalShare = total > 0 ? (total / participants.length).toFixed(2) : "";
                const sum = participants.reduce(
                  (acc, p) => acc + (parseFloat((customShares[p.id] ?? "").replace(",", ".")) || 0),
                  0,
                );
                const balanced = Math.abs(sum - total) < 0.01;
                return (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-2 pt-2">
                      {participants.map((p) => (
                        <div key={p.id} className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 text-sm text-foreground">{p.name}</span>
                          <div className="relative w-28 shrink-0">
                            <span className="absolute start-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{fmt.currencySymbol()}</span>
                            <input
                              type="number"
                              aria-label={p.name}
                              inputMode="decimal"
                              value={customShares[p.id] ?? ""}
                              onChange={(e) => setCustomShares((s) => ({ ...s, [p.id]: e.target.value }))}
                              placeholder={equalShare}
                              className="min-h-12 w-full rounded-2xl bg-muted/40 border border-border/50 ps-14 pe-2 text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                          </div>
                        </div>
                      ))}
                      <span className={cn("text-[11px] tabular-nums", balanced ? "text-emerald-400" : "text-amber-400")}>
                        {fmt.money(sum)} / {fmt.money(total)}
                      </span>
                    </div>
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </div>

          </>}

          <div className="flex flex-wrap gap-2 pt-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="min-h-12 rounded-2xl border border-border px-5 text-sm font-semibold text-foreground">
                {t("nativeExtra.expenses.back", "Zurück")}
              </button>
            )}
            {step < 2 && (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                disabled={step === 0 && !(parseFloat(amount.replace(",", ".")) > 0) || step === 1 && !title.trim()}
                className="event-action flex-1"
              >
                {t("nativeExtra.expenses.next", "Weiter")}
                <ArrowRight className="ml-2 inline h-4 w-4" />
              </button>
            )}
          </div>

          {step === 2 && <>
          {/* Submit */}
          <motion.button
            whileTap={reduced ? undefined : { scale: .98 }}
            onClick={handleSubmit}
            disabled={saving || !title.trim() || !amount.trim() || !paidBy}
            className={cn(
              "event-action mt-2",
              (saving || !title.trim() || !amount.trim()) && "opacity-50 pointer-events-none"
            )}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {saving ? t("nativeExtra.expenses.saving", "Wird gespeichert...") : t("nativeExtra.expenses.save", "Ausgabe speichern")}
          </motion.button>
          </>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
