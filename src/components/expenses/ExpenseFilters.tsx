import { useTranslation } from "react-i18next";
import { ListFilter, SortAsc, Calendar, Clock, Users, Layers, User } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type FilterType = "all" | "paid" | "planned";
export type SortType = "date-desc" | "date-asc" | "amount-desc" | "amount-asc" | "category";
export type GroupType = "none" | "person" | "category" | "date";

interface Participant {
  id: string;
  name: string;
}

interface ExpenseFiltersProps {
  filter: FilterType;
  sort: SortType;
  groupBy: GroupType;
  filterByPerson: string;
  onFilterChange: (filter: FilterType) => void;
  onSortChange: (sort: SortType) => void;
  onGroupByChange: (group: GroupType) => void;
  onFilterByPersonChange: (personId: string) => void;
  participants: Participant[];
  counts: {
    all: number;
    paid: number;
    planned: number;
  };
}

export const ExpenseFilters = ({
  filter,
  sort,
  groupBy,
  filterByPerson,
  onFilterChange,
  onSortChange,
  onGroupByChange,
  onFilterByPersonChange,
  participants,
  counts,
}: ExpenseFiltersProps) => {
  const { t } = useTranslation();

  return (
    <div className="mb-4 space-y-2">
      <div role="group" aria-label={t("common.filter")} className="event-rail">
        {(["all", "paid", "planned"] as const).map(value => (
          <button key={value} type="button" className="event-filter shrink-0" aria-pressed={filter === value}
            onClick={() => onFilterChange(value)}>
            {t(value === "all" ? "expenses.filterAll" : value === "paid" ? "expenses.filterPaid" : "expenses.filterPlanned")}
            <span className="tabular-nums">{counts[value]}</span>
          </button>
        ))}
      </div>

      {/* Second row: Sort, Group by, Filter by Person */}
      <details className="rounded-2xl border border-border px-4">
        <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold">{t("common.filter")}</summary>
        <div className="grid gap-2 pb-4 md:grid-cols-3">
          {/* Sort select */}
          <Select value={sort} onValueChange={(v) => onSortChange(v as SortType)}>
            <SelectTrigger className="event-field h-auto whitespace-normal text-start [&>span]:line-clamp-none">
              <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                <SortAsc className="w-4 h-4 text-muted-foreground" />
                <SelectValue />
              </div>
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)] [&_[role=option]]:min-h-12">
              <SelectItem value="date-desc">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Clock className="w-4 h-4" />
                  {t("expenses.sortDateDesc")}
                </div>
              </SelectItem>
              <SelectItem value="date-asc">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Clock className="w-4 h-4" />
                  {t("expenses.sortDateAsc")}
                </div>
              </SelectItem>
              <SelectItem value="amount-desc">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  {t("expenses.sortAmountDesc")}
                </div>
              </SelectItem>
              <SelectItem value="amount-asc">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  {t("expenses.sortAmountAsc")}
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Group by select */}
          <Select value={groupBy} onValueChange={(v) => onGroupByChange(v as GroupType)}>
            <SelectTrigger className="event-field h-auto whitespace-normal text-start [&>span]:line-clamp-none">
              <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                <Layers className="w-4 h-4 text-muted-foreground" />
                <SelectValue placeholder={t("expenses.groupBy")} />
              </div>
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)] [&_[role=option]]:min-h-12">
              <SelectItem value="none">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <ListFilter className="w-4 h-4" />
                  {t("expenses.groupNone")}
                </div>
              </SelectItem>
              <SelectItem value="person">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Users className="w-4 h-4" />
                  {t("expenses.groupByPerson")}
                </div>
              </SelectItem>
              <SelectItem value="category">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Layers className="w-4 h-4" />
                  {t("expenses.groupByCategory")}
                </div>
              </SelectItem>
              <SelectItem value="date">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Calendar className="w-4 h-4" />
                  {t("expenses.groupByDate")}
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Filter by person select */}
          <Select value={filterByPerson} onValueChange={onFilterByPersonChange}>
            <SelectTrigger className="event-field h-auto whitespace-normal text-start [&>span]:line-clamp-none">
              <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                <User className="w-4 h-4 text-muted-foreground" />
                <SelectValue placeholder={t("expenses.filterByPerson")} />
              </div>
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)] [&_[role=option]]:min-h-12">
              <SelectItem value="all">
                <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                  <Users className="w-4 h-4" />
                  {t("expenses.allPersons")}
                </div>
              </SelectItem>
              {participants.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <div className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]">
                    <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-foreground">
                      {p.name.charAt(0)}
                    </div>
                    {p.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </details>
    </div>
  );
};
