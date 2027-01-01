import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, Loader2, RefreshCw, Search, X } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/components/auth/auth-context";
import { EventAction } from "@/components/dashboard/EventSurface";
import type { CustomQuestion, EventSettings } from "@/lib/survey-config";
import {
  type ResponseRow, type AttendanceFilter, CATEGORIES, timeAgo, makeOptionLabelResolver, filterResponses,
} from "./responseHelpers";
import { ResponsesSkeleton, ResponseCard, CategoryCard, PreferencesChart } from "./ResponseSubComponents";
import { SuggestionsSection, RestrictionsSection, PartialAvailabilitySection } from "./ResponseHighlightSections";
import { NoMatchingResponses, ResponseLoadError, ResponseOverview } from "./ResponseOverview";
import { InvitationRound } from "./InvitationRound";

interface NativeResponsesTabProps {
  eventId: string;
  customQuestions?: CustomQuestion[];
  settings?: EventSettings | null;
  onInvite?: () => void;
}

const FILTER_KEYS: { key: AttendanceFilter; i18nKey: string }[] = [
  { key: "alle", i18nKey: "filterAll" },
  { key: "yes", i18nKey: "filterYes" },
  { key: "maybe", i18nKey: "filterMaybe" },
  { key: "no", i18nKey: "filterNo" },
];

export default function NativeResponsesTab({ eventId, customQuestions, settings, onInvite }: NativeResponsesTabProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuthContext();
  const haptics = useHaptics();
  const resolveLabel = useMemo(() => makeOptionLabelResolver(settings, t), [settings, t]);
  const [filter, setFilter] = useState<AttendanceFilter>("alle");
  const [searchQuery, setSearchQuery] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  const { data: responses, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ["native-responses", eventId, user?.id],
    queryFn: async (): Promise<ResponseRow[]> => {
      const { data, error } = await supabase
        .from("responses")
        .select("*")
        .eq("event_id", eventId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ResponseRow[];
    },
    enabled: !!eventId,
  });

  const filtered = useMemo(() => filterResponses(responses ?? [], filter, searchQuery, i18n.language),
    [responses, filter, searchQuery, i18n.language]);
  const refresh = () => { if (!isRefetching) void refetch(); };
  const showList = () => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  };

  if (isLoading) return <ResponsesSkeleton />;
  if (!responses) return <ResponseLoadError onRetry={refresh} />;

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {isError && <ResponseLoadError />}
      <ResponseOverview rows={responses} onInvite={onInvite}
        action={<EventAction onClick={showList}>{t("eventStudio.responses.view")}<ArrowDown size={18} aria-hidden /></EventAction>}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {responses[0]?.created_at && <span className="text-muted-foreground">
          {t("nativeResponses.stats.latestResponse")} · {timeAgo(responses[0].created_at, t)}
        </span>}
        <button type="button" className="ms-auto flex min-h-12 items-center gap-2 rounded-2xl px-2 font-semibold hover:bg-muted"
          onClick={refresh} disabled={isRefetching} aria-busy={isRefetching}>
          {isRefetching ? <Loader2 className="motion-safe:animate-spin" size={16} aria-hidden /> : <RefreshCw size={16} aria-hidden />}
          {t("common.refresh")}
        </button>
      </div>
      {responses.length > 0 && <>
        <InvitationRound questions={customQuestions ?? []} responses={responses} />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className="min-w-0 space-y-2">
            <h3 className="mb-4 text-lg font-semibold leading-tight">{t("nativeResponses.categoryAnalysis")}</h3>
            {CATEGORIES.map(cat => (
              <CategoryCard key={cat.key} category={cat} responses={responses} resolveLabel={resolveLabel} />
            ))}
            <PreferencesChart responses={responses} resolveLabel={resolveLabel} />
          </section>
          <div className="min-w-0 space-y-4 empty:hidden">
            <SuggestionsSection responses={responses} />
            <RestrictionsSection responses={responses} />
            <PartialAvailabilitySection responses={responses} />
          </div>
        </div>

        <section className="space-y-4 pt-2">
          <h3 ref={heading} tabIndex={-1} className="scroll-mt-4 text-lg font-semibold leading-tight">
            {t("nativeResponses.individualResponses")} <span className="tabular-nums">({filtered.length})</span>
          </h3>
          <div className="relative">
            <Search size={18} aria-hidden className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2" />
            <input type="search" className="event-field !ps-12 !pe-12 [&::-webkit-search-cancel-button]:hidden"
              aria-label={t("nativeResponses.searchParticipants")} placeholder={t("nativeResponses.searchParticipants")}
              value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            {searchQuery && <button className="absolute end-0 top-0 grid size-12 place-items-center" type="button"
              aria-label={t("native.events.clearSearch")} onClick={() => setSearchQuery("")}><X size={18} aria-hidden /></button>}
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTER_KEYS.map(({key, i18nKey}) => (
              <button key={key} type="button" aria-pressed={filter === key} className="event-filter"
                onClick={() => { if (filter !== key) { haptics.select(); setFilter(key); } }}>
                {t(`nativeResponses.${i18nKey}`)}
              </button>
            ))}
          </div>
          {filtered.length === 0 ? (
            <NoMatchingResponses onReset={() => { setFilter("alle"); setSearchQuery(""); }} />
          ) : (
            <div className="grid items-start gap-2 lg:grid-cols-2">
              {filtered.map(r => <ResponseCard key={r.id} response={r} customQuestions={customQuestions} resolveLabel={resolveLabel} />)}
            </div>
          )}
        </section>
      </>}
    </div>
  );
}
