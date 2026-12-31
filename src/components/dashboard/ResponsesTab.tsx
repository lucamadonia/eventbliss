import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NoMatchingResponses, ResponseLoadError, ResponseOverview } from "@/components/native/responses/ResponseOverview";
import { ResponsesSkeleton } from "@/components/native/responses/ResponseSubComponents";
import {
  Download,
  Filter,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EventData } from "@/hooks/useEvent";
import { mergeWithDefaults } from "@/lib/survey-config";
import { makeOptionLabelResolver, filterResponses, type AttendanceFilter } from "@/components/native/responses/responseHelpers";

interface Response {
  id: string;
  participant: string;
  attendance: string;
  budget: string;
  destination: string;
  duration_pref: string;
  travel_pref: string;
  fitness_level: string;
  alcohol: string | null;
  restrictions: string | null;
  suggestions: string | null;
  partial_days: string | null;
  preferences: string[];
  date_blocks: string[];
  created_at: string;
}

interface ResponsesTabProps {
  event: EventData;
  responses: Response[];
  isLoading: boolean;
  loadError?: boolean;
  onRetry?: () => void;
  onInvite?: () => void;
}

export function ResponsesTab({ event, responses, isLoading, loadError, onRetry, onInvite }: ResponsesTabProps) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<AttendanceFilter>("alle");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  // Resolves raw option values (incl. AI-generated slugs) to display labels.
  const resolve = useMemo(
    () => makeOptionLabelResolver(mergeWithDefaults(event.settings), t),
    [event.settings, t],
  );

  const filteredResponses = filterResponses(responses, filter, "", i18n.language);

  const getAttendanceBadge = (attendance: string) => {
    switch (attendance) {
      case "yes":
        return (
          <Badge variant="default" className="whitespace-normal bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/15">
            {t("dashboard.responses.attendance.yes")}
          </Badge>
        );
      case "maybe":
        return (
          <Badge variant="default" className="whitespace-normal bg-amber-500/15 text-amber-900 dark:text-amber-200 hover:bg-amber-500/15">
            {t("dashboard.responses.attendance.maybe")}
          </Badge>
        );
      case "no":
        return (
          <Badge variant="default" className="whitespace-normal bg-red-500/15 text-red-900 dark:text-red-200 hover:bg-red-500/15">
            {t("dashboard.responses.attendance.no")}
          </Badge>
        );
      default:
        return <Badge variant="outline">{attendance}</Badge>;
    }
  };

  const exportCsv = () => {
    const headers = [
      t("dashboard.responses.columns.name"),
      t("dashboard.responses.columns.attendance"),
      t("dashboard.responses.columns.duration"),
      t("dashboard.responses.columns.budget"),
      t("dashboard.responses.columns.destination"),
      t("dashboard.responses.columns.fitness"),
      t("dashboard.responses.columns.alcohol"),
      t("dashboard.responses.columns.restrictions"),
      t("dashboard.responses.columns.suggestions"),
    ];

    const rows = filteredResponses.map((r) => [
      r.participant,
      resolve("attendance", r.attendance),
      resolve("duration_pref", r.duration_pref),
      resolve("budget", r.budget),
      resolve("destination", r.destination),
      resolve("fitness_level", r.fitness_level),
      r.alcohol ? resolve("alcohol", r.alcohol) : "",
      r.restrictions || "",
      r.suggestions || "",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${event.slug}-responses.csv`;
    link.click();
  };

  if (isLoading && !responses.length) return <ResponsesSkeleton />;
  if (loadError && !responses.length) return <ResponseLoadError onRetry={onRetry} />;

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {loadError && <ResponseLoadError onRetry={onRetry} />}
      <ResponseOverview rows={responses} onInvite={onInvite} />
      {responses.length > 0 && <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Select value={filter} onValueChange={(value) => setFilter(value as AttendanceFilter)}>
            <SelectTrigger aria-label={t("dashboard.responses.filter")} className="h-auto min-h-12 w-auto gap-2 rounded-2xl">
              <Filter size={16} aria-hidden />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">{t("common.all")}</SelectItem>
              <SelectItem value="yes">{t("dashboard.responses.attendance.yes")}</SelectItem>
              <SelectItem value="maybe">{t("dashboard.responses.attendance.maybe")}</SelectItem>
              <SelectItem value="no">{t("dashboard.responses.attendance.no")}</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="h-auto min-h-12 whitespace-normal rounded-2xl" onClick={exportCsv}>
            <Download size={16} aria-hidden />{t("dashboard.responses.exportCsv")}
          </Button>
        </div>

        {filteredResponses.length === 0 ? (
          <NoMatchingResponses onReset={() => setFilter("alle")} />
        ) : (
          <div className="event-card overflow-hidden">
            <Table className="table-fixed [&_th]:h-auto [&_th]:py-3 [&_th]:text-start [&_td]:p-2 [&_th]:px-2">
              <TableHeader>
                <TableRow>
                  <TableHead className="md:w-[22%]">{t("dashboard.responses.columns.name")}</TableHead>
                  <TableHead className="md:w-[18%]">{t("dashboard.responses.columns.attendance")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("dashboard.responses.columns.duration")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("dashboard.responses.columns.budget")}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("dashboard.responses.columns.destination")}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("dashboard.responses.columns.fitness")}</TableHead>
                  <TableHead className="w-16"><span className="sr-only">{t("common.actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredResponses.map((response) => {
                  const isExpanded = expandedRow === response.id;
                  return (
                    <Fragment key={response.id}>
                      <TableRow
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setExpandedRow(isExpanded ? null : response.id)}
                      >
                        <TableCell className="font-medium">{response.participant}</TableCell>
                        <TableCell>{getAttendanceBadge(response.attendance)}</TableCell>
                        <TableCell className="hidden md:table-cell">{resolve("duration_pref", response.duration_pref)}</TableCell>
                        <TableCell className="hidden md:table-cell">{resolve("budget", response.budget)}</TableCell>
                        <TableCell className="hidden lg:table-cell">{resolve("destination", response.destination)}</TableCell>
                        <TableCell className="hidden lg:table-cell">{resolve("fitness_level", response.fitness_level)}</TableCell>
                        <TableCell>
                          <button type="button" className="grid size-12 place-items-center rounded-2xl hover:bg-muted"
                            aria-label={`${t("nativeResponses.individualResponses")} · ${response.participant}`}
                            aria-expanded={isExpanded} onClick={(e) => {
                              e.stopPropagation();
                              setExpandedRow(isExpanded ? null : response.id);
                            }}>
                            {isExpanded ? <ChevronUp aria-hidden size={18} /> : <ChevronDown aria-hidden size={18} />}
                          </button>
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow key={`${response.id}-details`}>
                          <TableCell colSpan={7} className="bg-muted/30 p-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.duration")}:
                                </span>{" "}
                                {resolve("duration_pref", response.duration_pref)}
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.budget")}:
                                </span>{" "}
                                {resolve("budget", response.budget)}
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.destination")}:
                                </span>{" "}
                                {resolve("destination", response.destination)}
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.fitness")}:
                                </span>{" "}
                                {resolve("fitness_level", response.fitness_level)}
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.alcohol")}:
                                </span>{" "}
                                {response.alcohol ? resolve("alcohol", response.alcohol) : "-"}
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">
                                  {t("dashboard.responses.columns.travel")}:
                                </span>{" "}
                                {resolve("travel_pref", response.travel_pref)}
                              </div>
                              {response.preferences && response.preferences.length > 0 && (
                                <div className="sm:col-span-2 lg:col-span-3">
                                  <span className="font-medium text-muted-foreground">
                                    {t("dashboard.responses.columns.activities")}:
                                  </span>{" "}
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {response.preferences.map((pref, i) => (
                                      <Badge key={i} variant="secondary" className="text-xs">
                                        {resolve("preferences", pref)}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {response.restrictions && (
                                <div className="sm:col-span-2 lg:col-span-3">
                                  <span className="font-medium text-muted-foreground">
                                    {t("dashboard.responses.columns.restrictions")}:
                                  </span>{" "}
                                  {response.restrictions}
                                </div>
                              )}
                              {response.suggestions && (
                                <div className="sm:col-span-2 lg:col-span-3">
                                  <span className="font-medium text-muted-foreground">
                                    {t("dashboard.responses.columns.suggestions")}:
                                  </span>{" "}
                                  {response.suggestions}
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </>}
    </div>
  );
}
