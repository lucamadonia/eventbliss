import { useEffect, useState } from "react";
import { Ticket } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PurchasesOffering } from "@revenuecat/purchases-capacitor";
import { usePartyPass } from "@/hooks/usePartyAccess";
import { findPartyPass, purchasePartyPass } from "@/lib/revenuecat";
import { Button } from "@/components/ui/button";

export function PartyPassCard({ account, offering }: { account: string; offering: PurchasesOffering | null }) {
  const { t, i18n } = useTranslation();
  const key = "eventbliss:pass-check:" + account;
  const [waitingUntil, setWaitingUntil] = useState(() => Number(localStorage.getItem(key)) || 0);
  const pending = waitingUntil > Date.now();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const { expires, ready, refresh } = usePartyPass(account, pending);
  const pkg = findPartyPass(offering);
  useEffect(() => {
    if (!waitingUntil) return;
    if (!pending || expires) {
      localStorage.removeItem(key);
      setWaitingUntil(0);
      return;
    }
    const timer = window.setTimeout(() => setWaitingUntil(0), Math.min(86_400_000, waitingUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expires, pending, key, waitingUntil]);
  if (!expires && !pending && (!pkg || !ready || import.meta.env.VITE_PARTY_PASS_ENABLED !== "true")) return null;

  async function buy() {
    if (!ready || !pkg || busy || pending || expires) return;
    setBusy(true);
    setError(false);
    try {
      const latest = await refresh();
      if (!latest.isSuccess) { setError(true); return; }
      if (latest.data) return;
      const result = await purchasePartyPass(pkg, account);
      if (result.success) {
        const until = Date.now() + 86_400_000;
        setWaitingUntil(until);
        localStorage.setItem(key, String(until));
        await refresh();
      } else setError(!result.cancelled);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <section className="mb-6 flex flex-wrap items-center gap-4 rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 to-fuchsia-500/5 p-5">
    <Ticket className="size-8 text-primary" aria-hidden />
    <div className="min-w-0 flex-1 basis-56">
      <h2 className="text-xl font-bold">{t("partyPass.title")}</h2>
      <p role="status" className="text-sm text-muted-foreground">
        {expires ? t("partyPass.active", { date: new Date(expires).toLocaleString(i18n.language) }) :
          pending ? t("partyPass.pending") : t("partyPass.info")}
      </p>
      {error && <p role="alert">{t("partyPass.error")}</p>}
    </div>
    {!expires && (pending
      ? <Button variant="outline" onClick={() => void refresh()}>{t("partyPass.check")}</Button>
      : <Button onClick={buy} disabled={busy}>{t("partyPass.buy", { price: pkg.product.priceString })}</Button>)}
  </section>;
}
