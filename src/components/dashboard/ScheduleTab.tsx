import { useMemo } from "react";
import { Calendar, AlertCircle, CheckCircle, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EventSurface } from "./EventSurface";
import { ResponseLoadError } from "@/components/native/responses/ResponseOverview";
import type { EventData } from "@/hooks/useEvent";

interface ResponseStats {
  date_blocks: Record<string, { yes: number; maybe: number; total: number }>;
  attendance: { yes: number; maybe: number; no: number };
}

interface ScheduleTabProps {
  event: EventData;
  stats: ResponseStats | null;
  isLoading: boolean;
  loadError?: boolean;
  onRetry?: () => void;
}

interface BlockScore {
  block: string;
  label: string;
  yesCount: number;
  maybeCount: number;
  totalScore: number;
  percentage: number;
}

export const ScheduleTab = ({ event, stats, isLoading, loadError, onRetry }: ScheduleTabProps) => {
  const { t } = useTranslation();
  const blockScores = useMemo(() => {
    if (!stats || !event.settings?.date_blocks) return [];

    const dateBlocks = event.settings.date_blocks as Record<string, string>;
    const scores: BlockScore[] = [];
    const maxPossible = (stats.attendance.yes || 0) + (stats.attendance.maybe || 0);

    Object.entries(dateBlocks).forEach(([key, label]) => {
      const blockData = stats.date_blocks[key] || { yes: 0, maybe: 0, total: 0 };
      const totalScore = blockData.yes + (blockData.maybe * 0.5);
      
      scores.push({
        block: key,
        label: label as string,
        yesCount: blockData.yes,
        maybeCount: blockData.maybe,
        totalScore,
        percentage: maxPossible > 0 ? Math.round((totalScore / maxPossible) * 100) : 0,
      });
    });

    // Sort by score descending
    return scores.sort((a, b) => b.totalScore - a.totalScore);
  }, [stats, event]);

  if (loadError && !stats) return <ResponseLoadError onRetry={onRetry} />;
  if (isLoading && !stats) {
    return (
      <div className="event-card p-8 text-center">
        <div className="mx-auto mb-4 h-8 w-1/2 rounded bg-muted" />
        <p className="text-muted-foreground">{t('dashboard.schedule.loading')}</p>
      </div>
    );
  }

  const lockedBlock = event.settings?.locked_block ?? event.locked_block;
  const lockedLabel = lockedBlock && (event.settings?.date_blocks?.[lockedBlock] || lockedBlock);
  if (!stats || blockScores.length === 0) {
    if (lockedLabel) {
      return <EventSurface title={lockedLabel} label={t("dashboard.schedule.locked")} icon={CheckCircle} />;
    }
    return (
      <div className="event-card p-8 text-center">
        <Calendar className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="font-display text-xl font-bold mb-2">{t('dashboard.schedule.noData')}</h3>
        <p className="text-muted-foreground">
          {t('dashboard.schedule.noDataDesc')}
        </p>
      </div>
    );
  }

  const topBlocks = blockScores.slice(0, 2).filter(block => block.totalScore > 0);

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      {loadError && <ResponseLoadError onRetry={onRetry} />}
      <EventSurface
        title={lockedLabel || (topBlocks.length ? topBlocks.map(block => block.label).join(" · ") : t("dashboard.schedule.noData"))}
        context={topBlocks.length || lockedLabel ? undefined : t("dashboard.schedule.noDataDesc")}
        label={lockedLabel ? t("dashboard.schedule.locked")
          : topBlocks.length ? t("dashboard.schedule.topRecommendations") : undefined}
        icon={lockedBlock ? CheckCircle : Trophy}
      />

      {/* All Blocks List */}
      <div className="event-card p-6">
        <h3 className="mb-4 font-semibold">{t('dashboard.schedule.allDates')}</h3>
        <div className="space-y-3">
          {blockScores.map(block => (
            <div
              key={block.block}
              className={`p-4 rounded-lg border transition-colors ${
                lockedBlock === block.block
                  ? "border-green-500/50 bg-green-500/10"
                  : "border-border bg-background/30"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">
                    {t('dashboard.schedule.block')} {block.block}
                  </span>
                  {lockedBlock === block.block && (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-green-500/20 text-emerald-900 dark:text-emerald-200">
                      {t('dashboard.schedule.locked')}
                    </span>
                  )}
                </div>
                <span className="font-semibold tabular-nums">{stats.attendance.yes + stats.attendance.maybe > 0 ? `${block.percentage}%` : "—"}</span>
              </div>
              
              <p className="text-sm text-muted-foreground mb-3">{block.label}</p>
              
              {/* Progress Bar */}
              <div className="h-2 rounded-full bg-muted/50 overflow-hidden">
                <div
                  className="h-full bg-primary motion-safe:transition-[width] motion-safe:duration-150"
                  style={{ width: `${block.percentage}%` }}
                />
              </div>
              
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-green-400" />
                  {block.yesCount} {t('dashboard.schedule.yes')}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-yellow-400" />
                  {block.maybeCount} {t('dashboard.schedule.maybe')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="event-card p-4">
        <div className="flex items-start gap-2 text-sm text-muted-foreground">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <p>
            {t('dashboard.schedule.legend')}
          </p>
        </div>
      </div>
    </div>
  );
};
