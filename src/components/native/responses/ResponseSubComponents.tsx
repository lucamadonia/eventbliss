import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronDown, Heart, MessageSquare, AlertTriangle, Star,
  CalendarDays, MapPin, DollarSign, Car, Dumbbell, Wine, ListChecks,
} from "lucide-react";
import type { CustomQuestion } from "@/lib/survey-config";
import { useHaptics } from "@/hooks/useHaptics";
import { cn } from "@/lib/utils";
import {
  type ResponseRow, type CategoryDef, type OptionLabelResolver,
  ATTENDANCE_CONFIG, timeAgo, getInitials, countValues, translateValue,
} from "./responseHelpers";

export function ResponsesSkeleton() {
  const { t } = useTranslation();
  return <div className="space-y-4" role="status" aria-busy="true">
    <span className="sr-only">{t("dashboard.responses.loading")}</span>
    <div className="h-52 rounded-[28px] bg-muted" />
    {[1, 2, 3].map(key => <div key={key} className="event-card h-20 p-4">
      <div className="mb-2 h-4 w-2/3 rounded bg-muted" />
      <div className="h-3 w-1/3 rounded bg-muted" />
    </div>)}
  </div>;
}

export function DetailPill({ label, value, icon: Icon }: { label: string; value: string; icon: typeof MapPin }) {
  return (
    <div className="rounded-xl bg-foreground/5 px-3 py-2 space-y-0.5">
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <Icon className="w-2.5 h-2.5" /> {label}
      </p>
      <p className="text-xs font-medium text-foreground">{value}</p>
    </div>
  );
}

// ─── ChoicePills (multi-select answers) ──────────────────────────

export function ChoicePills({ label, icon: Icon, choices }: { label: string; icon: typeof MapPin; choices: string[] }) {
  return (
    <div className="rounded-xl bg-foreground/5 px-3 py-2 space-y-1">
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <Icon className="w-2.5 h-2.5" /> {label}
      </p>
      <div className="flex flex-wrap gap-1">
        {choices.map((c, i) => (
          <span key={i} className="px-2 py-0.5 rounded-full text-xs font-medium bg-violet-500/10 text-foreground border border-violet-500/20">
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

function CustomAnswer({ question, value }: { question: CustomQuestion; value: string | boolean }) {
  const { t } = useTranslation();
  if (question.type === "toggle") {
    return <p className="text-xs font-medium text-foreground">{t(value === true || value === "true" ? "common.yes" : "common.no")}</p>;
  }
  if (question.type === "rating") {
    return <p className="text-xs font-medium text-foreground"><Star aria-hidden className="inline" size={16} /> {String(value)}/5</p>;
  }
  if (question.type === "checkbox") {
    const parts = String(value).split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1">
        {parts.map((p, i) => (
          <span key={i} className="px-2 py-0.5 rounded-full text-xs font-medium bg-violet-500/10 text-foreground border border-violet-500/20">
            {p}
          </span>
        ))}
      </div>
    );
  }
  return <p className="text-xs font-medium text-foreground break-words">{String(value)}</p>;
}

// ─── ResponseCard ────────────────────────────────────────────────

export function ResponseCard({ response, customQuestions, resolveLabel }: { response: ResponseRow; customQuestions?: CustomQuestion[]; resolveLabel?: OptionLabelResolver }) {
  const { t } = useTranslation();
  // Falls back to the legacy hardcoded map when no resolver is provided.
  const resolve: OptionLabelResolver = resolveLabel ?? ((field, value) => translateValue(value, field, t));
  const [expanded, setExpanded] = useState(false);
  const haptics = useHaptics();
  const att = ATTENDANCE_CONFIG[response.attendance as keyof typeof ATTENDANCE_CONFIG];
  const AttIcon = att?.icon;

  return (
    <div className="event-card">
      <button type="button" className="flex w-full items-center gap-3 p-4 text-start" aria-expanded={expanded}
        onClick={() => { haptics.light(); setExpanded(!expanded); }}>
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">
          {getInitials(response.participant)}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-display font-semibold text-foreground">{response.participant}</p>
            {att && (
              <div className={cn("event-status border", att.bg, att.text, att.border)}>
                {AttIcon && <AttIcon className="w-2.5 h-2.5" />}
                {t(`nativeResponses.attendance.${att.i18nKey}`)}
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {timeAgo(response.created_at, t)}
            {response.de_city && ` · ${response.de_city}`}
          </p>
        </div>
        <ChevronDown aria-hidden size={18} className={cn("shrink-0 motion-safe:transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
            <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border/50">
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
                {response.meta?.budget_choices && response.meta.budget_choices.length > 1 ? (
                  <ChoicePills label={t("dashboard.responses.columns.budget")} icon={DollarSign} choices={response.meta.budget_choices.map((c) => resolve("budget", c))} />
                ) : (
                  <DetailPill label={t("dashboard.responses.columns.budget")} value={resolve("budget", response.budget)} icon={DollarSign} />
                )}
                {response.meta?.destination_choices && response.meta.destination_choices.length > 1 ? (
                  <ChoicePills label={t("dashboard.responses.columns.destination")} icon={MapPin} choices={response.meta.destination_choices.map((c) => resolve("destination", c))} />
                ) : (
                  <DetailPill label={t("dashboard.responses.columns.destination")} value={resolve("destination", response.destination)} icon={MapPin} />
                )}
                {response.meta?.duration_choices && response.meta.duration_choices.length > 1 ? (
                  <ChoicePills label={t("dashboard.responses.columns.duration")} icon={CalendarDays} choices={response.meta.duration_choices.map((c) => resolve("duration_pref", c))} />
                ) : (
                  <DetailPill label={t("dashboard.responses.columns.duration")} value={resolve("duration_pref", response.duration_pref)} icon={CalendarDays} />
                )}
                <DetailPill label={t("dashboard.responses.columns.travel")} value={resolve("travel_pref", response.travel_pref)} icon={Car} />
                <DetailPill label={t("dashboard.responses.columns.fitness")} value={resolve("fitness_level", response.fitness_level)} icon={Dumbbell} />
                <DetailPill label={t("dashboard.responses.columns.alcohol")} value={resolve("alcohol", response.alcohol || "") || t("nativeResponses.noAnswer")} icon={Wine} />
              </div>

              {response.preferences?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                    <Heart className="w-3 h-3" /> {t("nativeResponses.preferences")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {response.preferences.map((pref, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full text-xs font-medium bg-violet-500/10 text-foreground border border-violet-500/20">
                        {resolve("preferences", pref)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {response.restrictions && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold">
                    {t("dashboard.responses.columns.restrictions")}
                  </p>
                  <p className="text-xs text-foreground/80 bg-foreground/5 rounded-xl px-3 py-2">{response.restrictions}</p>
                </div>
              )}

              {response.suggestions && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> {t("dashboard.responses.columns.suggestions")}
                  </p>
                  <p className="text-xs text-foreground/80 bg-foreground/5 rounded-xl px-3 py-2 italic">
                    &ldquo;{response.suggestions}&rdquo;
                  </p>
                </div>
              )}

              {response.date_blocks?.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                    <CalendarDays className="w-3 h-3" /> {t("nativeResponses.availableDates")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {response.date_blocks.map((d, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-500/10 text-foreground border border-cyan-500/20">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {response.partial_days && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> {t("nativeResponses.sections.partialAvailability")}
                  </p>
                  <p className="text-xs text-foreground/80 bg-foreground/5 rounded-xl px-3 py-2">{response.partial_days}</p>
                </div>
              )}

              {response.meta?.custom_answers && customQuestions && customQuestions.length > 0 && (() => {
                const entries = Object.entries(response.meta.custom_answers)
                  .map(([id, val]) => ({ question: customQuestions.find((cq) => cq.id === id), val }))
                  .filter((e): e is { question: CustomQuestion; val: string | boolean } => !!e.question);
                if (entries.length === 0) return null;
                return (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1">
                      <ListChecks className="w-3 h-3" /> {t("nativeResponses.customAnswers")}
                    </p>
                    <div className="space-y-1.5">
                      {entries.map(({ question, val }) => (
                        <div key={question.id} className="rounded-xl bg-foreground/5 px-3 py-2 space-y-0.5">
                          <p className="text-xs text-muted-foreground">{question.label}</p>
                          <CustomAnswer question={question} value={val} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
      )}
    </div>
  );
}

function Breakdown({ title, icon: Icon, values }: { title: string; icon: typeof Heart; values: string[] }) {
  const [open, setOpen] = useState(false);
  const haptics = useHaptics();
  const ranking = Object.entries(countValues(values)).sort((a, b) => b[1] - a[1]);
  if (!ranking.length) return null;
  const [leading, max] = ranking[0];
  return <div className="event-card">
    <button type="button" className="flex w-full items-center gap-3 p-4 text-start"
      aria-expanded={open} onClick={() => { haptics.light(); setOpen(!open); }}>
      <Icon aria-hidden size={20} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{leading} · {max}</span>
      </span>
      <ChevronDown aria-hidden size={18} className={cn("motion-safe:transition-transform", open && "rotate-180")} />
    </button>
    {open && <dl className="space-y-3 border-t p-4">
      {ranking.map(([label, count]) => <div key={label} className="grid grid-cols-[1fr_auto] gap-2 text-sm">
        <dt>{label}</dt><dd className="font-semibold tabular-nums">{count}</dd>
        <dd aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{width: `${100*count/max}%`}} />
        </dd>
      </div>)}
    </dl>}
  </div>;
}

export function CategoryCard({ category, responses, resolveLabel }: {
  category: CategoryDef; responses: ResponseRow[]; resolveLabel: OptionLabelResolver;
}) {
  const { t } = useTranslation();
  const values = responses.flatMap(row => {
    const value = row[category.key];
    return typeof value === "string" && value ? [resolveLabel(category.key, value)] : [];
  });
  return <Breakdown title={t(`nativeResponses.categories.${category.i18nKey}`)} icon={category.icon} values={values} />;
}

export function PreferencesChart({ responses, resolveLabel }: { responses: ResponseRow[]; resolveLabel: OptionLabelResolver }) {
  const { t } = useTranslation();
  const values = responses.flatMap(row => (row.preferences ?? []).map(pref => resolveLabel("preferences", pref)));
  return <Breakdown title={t("nativeResponses.activitiesAndPreferences")} icon={Heart} values={values} />;
}
