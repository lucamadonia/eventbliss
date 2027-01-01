import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { ArrowRight, Send, Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface Balance {
  id: string;
  name: string;
  paid: number;
  owes: number;
  balance: number;
}

interface Settlement {
  from: string;
  to: string;
  amount: number;
  fromBalance?: Balance;
  toBalance?: Balance;
}

interface SettlementCardProps {
  settlement: Settlement;
  currency: string;
  index?: number;
  onMarkPaid?: (settlement: Settlement) => void;
}

export const SettlementCard = ({ settlement, currency, onMarkPaid }: SettlementCardProps) => {
  const { t } = useTranslation();

  const { money } = useExpenseFormat(currency);
  const handleShare = async () => {
    const message = `💸 ${t("expenses.settlementMessage", {
      from: settlement.from,
      to: settlement.to,
      amount: money(settlement.amount),
    })}`;

    try {
      if (navigator.share) {
        await navigator.share({ text: message });
        return;
      }
      await navigator.clipboard.writeText(message);
      toast({
        title: t("common.copied"),
        description: t("expenses.settlementCopied"),
      });
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        toast({ title: t("common.error"), variant: "destructive" });
      }
    }
  };

  const formatBalance = (balance: Balance | undefined) => {
    if (!balance) return null;
    return t("expenses.balanceTooltip", {
      name: balance.name,
      paid: money(balance.paid),
      owes: money(balance.owes),
      balance: money(balance.balance),
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted p-4">
      <div className="min-w-0 flex-[1_1_10rem]">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <TooltipProvider>
            {([settlement.fromBalance, settlement.toBalance] as const).map((balance, i) => (
              <div key={i} className="flex min-w-0 items-center gap-2">
                {i === 1 && <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />}
                <Tooltip>
                  <TooltipTrigger className="min-h-12 text-start">
                    {i === 0 ? settlement.from : settlement.to}
                  </TooltipTrigger>
                  {balance && <TooltipContent className="max-w-xs">{formatBalance(balance)}</TooltipContent>}
                </Tooltip>
              </div>
            ))}
          </TooltipProvider>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("expenses.owes")} <bdi className="font-semibold tabular-nums text-foreground">{money(settlement.amount)}</bdi>
        </p>
      </div>
      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleShare}
          aria-label={t("common.share")}
          className="size-12 text-foreground"
        >
          <Send className="w-4 h-4" />
        </Button>
        {onMarkPaid && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMarkPaid(settlement)}
            className="min-h-12 whitespace-normal border-border text-foreground"
          >
            <Check className="w-4 h-4 mr-1" />
            {t("expenses.paid")}
          </Button>
        )}
      </div>
    </div>
  );
};

interface SettlementListProps {
  settlements: Settlement[];
  currency: string;
  balances?: Balance[];
  onMarkPaid?: (settlement: Settlement) => void;
}

export const SettlementList = ({ settlements, currency, balances, onMarkPaid }: SettlementListProps) => {
  const { t } = useTranslation();

  if (settlements.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-8"
      >
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
          <Check className="w-8 h-8 text-green-500" />
        </div>
        <p className="font-medium text-green-400">{t("expenses.allSettled")}</p>
        <p className="text-sm text-muted-foreground mt-1">{t("expenses.noSettlementsNeeded")}</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      {settlements.map((settlement, index) => (
        <SettlementCard
          key={`${settlement.from}-${settlement.to}-${settlement.amount}`}
          settlement={settlement}
          currency={currency}
          index={index}
          onMarkPaid={onMarkPaid}
        />
      ))}
    </div>
  );
};
