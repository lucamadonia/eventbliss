import { useTranslation } from "react-i18next";
import { useExpenseFormat } from "@/components/expenses-v2/useExpenseFormat";
import { 
  Car, 
  Home, 
  Target, 
  Utensils, 
  Beer, 
  Gift, 
  Wallet,
  MoreVertical,
  Pencil,
  Trash2,
  Calendar,
  Clock,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  deletion_reason?: string | null;
}

interface ExpenseCardProps {
  expense: Expense;
  onEdit?: (expense: Expense) => void;
  onDelete?: (expense: Expense) => void;
  onRestore?: (expense: Expense) => void;
  index?: number;
  isDeleted?: boolean;
}

const CATEGORY_ICONS: Record<string, typeof Car> = {
  transport: Car, accommodation: Home, activities: Target, food: Utensils,
  drinks: Beer, gifts: Gift, other: Wallet,
};

export const ExpenseCard = ({ expense, onEdit, onDelete, onRestore, isDeleted = false }: ExpenseCardProps) => {
  const { t } = useTranslation();
  const fmt = useExpenseFormat(expense.currency);
  const IconComponent = CATEGORY_ICONS[expense.category] || Wallet;

  return (
    <div className="flex flex-wrap items-center gap-2 py-4 [overflow-wrap:anywhere]">
      <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-muted">
        <IconComponent className="size-5" aria-hidden />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-[1_1_7rem]">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h4 className={`font-semibold ${isDeleted ? "line-through text-muted-foreground" : ""}`}>
            {expense.description}
          </h4>
          {expense.is_planned && (
            <Badge variant="outline" className="shrink-0 text-xs bg-orange-500/10 text-amber-900 dark:text-amber-300 border-orange-500/30">
              <Calendar className="w-3 h-3 mr-1" />
              {t("expenses.planned")}
            </Badge>
          )}
          {isDeleted && (
            <Badge variant="outline" className="shrink-0 text-xs bg-destructive/10 text-destructive border-destructive/30">
              <Trash2 className="w-3 h-3 mr-1" />
              {t("common.delete")}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{expense.paid_by}</span>
          <span className="text-muted-foreground/50">•</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {fmt.shortDate(expense.expense_date ? expense.expense_date + "T12:00:00" : expense.created_at)}
          </span>
          {isDeleted && expense.deletion_reason && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <span className="text-xs italic text-destructive/70">"{expense.deletion_reason}"</span>
            </>
          )}
        </div>
      </div>

      {/* Amount */}
      <div className="ms-auto text-end">
        <p className={`font-semibold tabular-nums ${expense.is_planned ? "text-amber-900 dark:text-amber-300" : isDeleted ? "text-muted-foreground line-through" : "text-foreground"}`}>
          {fmt.money(expense.amount)}
        </p>
        <p className="text-xs text-muted-foreground capitalize">
          {t(`expenses.categories.${expense.category}`)}
        </p>
      </div>

      {/* Actions */}
      {isDeleted && onRestore ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onRestore(expense)}
          className="h-auto min-h-12 whitespace-normal"
        >
          <RotateCcw className="w-4 h-4 mr-1" />
          {t("expenses.restore")}
        </Button>
      ) : !expense.is_planned && (onEdit || onDelete) ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={t("common.actions") + " · " + expense.description} className="grid size-12 shrink-0 place-items-center rounded-2xl hover:bg-muted">
              <MoreVertical className="w-4 h-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="[&_[role=menuitem]]:min-h-12">
            {onEdit && (
              <DropdownMenuItem onClick={() => onEdit(expense)}>
                <Pencil className="w-4 h-4 mr-2" />
                {t("common.edit")}
              </DropdownMenuItem>
            )}
            {onDelete && (
              <DropdownMenuItem onClick={() => onDelete(expense)} className="text-destructive focus:text-destructive">
                <Trash2 className="w-4 h-4 mr-2" />
                {t("common.delete")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
};
