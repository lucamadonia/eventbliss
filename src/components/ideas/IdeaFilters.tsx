import { useTranslation } from "react-i18next";
import { type Filters, type IdeaTab } from "./discovery";

interface IdeaFilterProps {
  tab: IdeaTab;
  filters: Filters;
  onChange: (filters: Filters) => void;
  clear: () => void;
}

const events = ["bachelor", "bachelorette", "wedding", "birthday", "family", "team", "trip", "other"];
const flags = { kids: "kidsFriendly", classic: "classic", alcoholFree: "alcoholFree" } as const;

export function IdeaFilters({ tab, filters, onChange, clear }: IdeaFilterProps) {
  const { t } = useTranslation();
  const select = "mt-2 block min-h-12 w-full rounded-2xl border border-input bg-card px-3 text-foreground";
  return (
    <fieldset className="mt-4 flex min-w-0 flex-wrap items-end gap-x-4 gap-y-2 rounded-[20px] bg-muted p-4">
      <legend className="sr-only">{t("gamesLibrary.filters.title")}</legend>
      <label className="min-w-0 flex-[1_1_12rem]">
        {t("gamesLibrary.filters.eventType")}
        <select value={filters.event} onChange={e => onChange({ ...filters, event: e.target.value })} className={select}>
          <option value="all">{t("common.all")}</option>
          {events.map(id => <option key={id} value={id}>{t(`eventTypes.${id}`)}</option>)}
        </select>
      </label>
      {tab === "games" && <>
        <label className="min-w-0 flex-[1_1_12rem]">
          {t("gamesLibrary.filters.difficulty")}
          <select value={filters.level} onChange={e => onChange({ ...filters, level: e.target.value })} className={select}>
            <option value="all">{t("common.all")}</option>
            {["easy", "medium", "hard"].map(id => <option key={id} value={id}>{t(`native.ideas.difficulty.${id}`)}</option>)}
          </select>
        </label>
        {(Object.keys(flags) as (keyof typeof flags)[]).map(key => (
          <label key={key} className="flex min-h-12 min-w-0 cursor-pointer items-center gap-2">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={filters[key]}
              onChange={e => onChange({ ...filters, [key]: e.target.checked })} />
            {t(`gamesLibrary.filters.${flags[key]}`)}
          </label>
        ))}
      </>}
      <button type="button" className="min-h-12 font-semibold text-primary" onClick={clear}>
        {t("gamesLibrary.filters.clear")}
      </button>
    </fieldset>
  );
}
