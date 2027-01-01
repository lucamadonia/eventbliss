import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { prefetchExpensesV2 } from "@/hooks/expenses";
import { EventHeading, EventNavigation } from "@/components/dashboard/EventNavigation";
import { EventAction } from "@/components/dashboard/EventSurface";
import { keptSections, resolveSection } from "@/lib/event-sections";
import {
  LayoutDashboard,
  Calendar,
  MapPin,
  Lightbulb,
  Settings,
  MessageSquare,
  Wallet,
  AlertCircle,
  Sparkles,
  ClipboardList,
  ClipboardCheck,
} from "lucide-react";
import { useEvent } from "@/hooks/useEvent";
import { useParticipantPermissions } from "@/hooks/useParticipantPermissions";
import { OverviewTab } from "@/components/dashboard/OverviewTab";
import { ScheduleTab } from "@/components/dashboard/ScheduleTab";
import { DestinationTab } from "@/components/dashboard/DestinationTab";
import { IdeasTab } from "@/components/dashboard/IdeasTab";
import { SettingsTab } from "@/components/dashboard/SettingsTab";
import { MessagesTab } from "@/components/dashboard/MessagesTab";
import { AIAssistantTab } from "@/components/dashboard/AIAssistantTab";
import { FormBuilderTab } from "@/components/dashboard/FormBuilderTab";
import { AgenciesTab } from "@/components/dashboard/AgenciesTab";
import { PlannerTab } from "@/components/dashboard/PlannerTab";
import { ResponsesTab } from "@/components/dashboard/ResponsesTab";
// Full-featured expenses page: split (equal / custom / percentage), paywall at 5+
import EventExpenses from "@/pages/EventExpenses";
import EventExpensesV2 from "@/pages/EventExpensesV2";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";
import { FileEdit, Building2 } from "lucide-react";
import { useAuthContext } from "@/components/auth/auth-context";
import { edgeHeaders } from "@/lib/edge";
import { GuestEventWarning } from "@/components/dashboard/GuestEventWarning";

const tabs = [
  { id: "overview", labelKey: "dashboard.tabs.overview", icon: LayoutDashboard },
  { id: "planner", labelKey: "dashboard.tabs.planner", icon: ClipboardList },
  { id: "expenses", labelKey: "dashboard.tabs.expenses", icon: Wallet },
  { id: "responses", labelKey: "dashboard.tabs.responses", icon: ClipboardCheck },
  { id: "formbuilder", labelKey: "dashboard.tabs.form", icon: FileEdit },
  { id: "schedule", labelKey: "dashboard.tabs.schedule", icon: Calendar },
  { id: "destination", labelKey: "dashboard.tabs.destination", icon: MapPin },
  { id: "ideas", labelKey: "dashboard.tabs.ideas", icon: Lightbulb },
  { id: "agencies", labelKey: "dashboard.tabs.agencies", icon: Building2 },
  { id: "ai", labelKey: "nativeDashboard.tabs.planning", icon: Sparkles },
  { id: "messages", labelKey: "dashboard.tabs.messages", icon: MessageSquare },
  { id: "settings", labelKey: "dashboard.tabs.settings", icon: Settings },
];

interface ResponseStats {
  total_responses: number;
  attendance: { yes: number; maybe: number; no: number };
  date_blocks: Record<string, { yes: number; maybe: number; total: number }>;
  budgets: Record<string, number>;
  destinations: Record<string, number>;
  activities: Record<string, number>;
  fitness_levels: Record<string, number>;
}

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

export default function EventDashboard() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuthContext();
  return <WebEventWorkspace key={JSON.stringify([slug, user?.id])} slug={slug} />;
}

function WebEventWorkspace({ slug }: { slug?: string }) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { event, participants, participantsKnown, responseCount, responseCountKnown, isLoading, errorKind, refetch } = useEvent(slug);
  const { user } = useAuthContext();
  const { allowedTabs, isOrganizer, currentParticipant } = useParticipantPermissions(event, participants);
  const [todayRequest, setTodayRequest] = useState(0);
  const { enabled: expensesV2Off } = useFeatureFlag("expenses_v2_off");
  const qc = useQueryClient();
  const [requested, setRequested] = useState("overview");
  const visibleTabs = tabs.filter(tab => allowedTabs.includes(tab.id));
  const activeTab = resolveSection(visibleTabs.map(tab => tab.id), requested);
  const visited = useRef(new Set<string>());
  if (activeTab) visited.current.add(activeTab);
  const canViewResponses = allowedTabs.includes("responses");
  const canReadDetails = canViewResponses || allowedTabs.includes("ideas");
  const showExpenses = allowedTabs.includes("expenses");

  useEffect(() => {
    if (activeTab && requested !== activeTab) setRequested(activeTab);
  }, [requested, activeTab]);
  useEffect(() => {
    if (showExpenses && !expensesV2Off && event?.id) void prefetchExpensesV2(qc, event.id);
  }, [showExpenses, expensesV2Off, event?.id, qc]);

  // Public tabs can include aggregated date votes without a list of respondents.
  const statsQuery = useQuery({
    queryKey: ["dashboard-results", event?.id, user?.id, canReadDetails],
    enabled: !!event?.id && (canReadDetails || !!user && ["schedule", "destination", "ai"].some(id => allowedTabs.includes(id))),
    retry: false,
    staleTime: 60_000,
    queryFn: async ({signal}) => {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-responses?event_id=${event!.id}`,
        { headers: await edgeHeaders(), signal });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (!data.success || !Array.isArray(data.responses)) throw new Error("Missing results");
      return { stats: data.stats as ResponseStats | null, responses: (canReadDetails ? data.responses : []) as Response[] };
    },
  });
  const stats = statsQuery.data?.stats ?? null;
  const responses = statsQuery.data?.responses ?? [];
  const statsLoading = statsQuery.isLoading;
  if (isLoading) return <div role="status" className="mx-auto max-w-6xl space-y-4 p-5">
    <span className="sr-only">{t("nativeDashboard.loading")}</span>
    <div className="h-24 rounded-2xl bg-muted" /><div className="h-64 rounded-[28px] bg-muted" />
  </div>;
  if (!event || !activeTab) return <div role="alert" className="mx-auto max-w-lg space-y-4 p-5">
    <AlertCircle aria-hidden />
    <h1 className="text-xl font-semibold">{t(!event ? errorKind === "network" ? "nativeDashboard.loadError" : "nativeDashboard.notFound" : "eventStudio.unavailable")}</h1>
    {errorKind === "network" && <EventAction onClick={refetch}>{t("common.retry")}</EventAction>}
    <button className="block min-h-12" type="button" onClick={() => navigate("/")}>{t("nativeTabs.home")}</button>
  </div>;

  const renderTabContent = (id: string) => {
    switch (id) {
      case "overview":
        return (
          <OverviewTab
            canHost={isOrganizer}
            member={isOrganizer || !!currentParticipant}
            onToday={() => { setTodayRequest(current => current + 1); setRequested("planner"); }}
            event={event}
            participants={participantsKnown ? participants : undefined}
            allowedTabs={allowedTabs}
            responseCount={responseCountKnown && canViewResponses ? responseCount : undefined}
            slug={slug!}
            onTabChange={setRequested}
          />
        );
      case "expenses":
        return expensesV2Off ? <EventExpenses embedded /> : <EventExpensesV2 event={event} participants={participants} />;
      case "responses":
        return <ResponsesTab event={event} responses={responses} isLoading={statsLoading}
          loadError={statsQuery.isError} onRetry={() => void statsQuery.refetch()}
          onInvite={allowedTabs.includes("messages") ? () => setRequested("messages") : undefined} />;
      case "formbuilder":
        return <FormBuilderTab event={event} onUpdate={refetch} />;
      case "schedule":
        return <ScheduleTab event={event} stats={stats} isLoading={statsLoading}
          loadError={statsQuery.isError} onRetry={() => void statsQuery.refetch()} />;
      case "destination":
        return <DestinationTab event={event} stats={stats} isLoading={statsLoading} />;
      case "ideas":
        return <IdeasTab responses={responses} isLoading={statsLoading} />;
      case "planner":
        return <PlannerTab event={event} participants={participants} canManage={isOrganizer} todayRequest={todayRequest} />;
      case "agencies":
        return <AgenciesTab event={event} participants={participants} />;
      case "ai":
        return <AIAssistantTab event={event} stats={stats} participantCount={participants.length} responseCount={responseCount} />;
      case "messages":
        return <MessagesTab event={event} slug={slug!} participants={participantsKnown ? participants : undefined}
          canViewResponses={canViewResponses} responseCount={responseCountKnown && canViewResponses ? responseCount : undefined} />;
      case "settings":
        return <SettingsTab event={event} participants={participants} participantsKnown={participantsKnown} onUpdate={refetch} />;
      default:
        return null;
    }
  };

  return <div className="event-dashboard flex h-dvh flex-col bg-background">
    <header className="event-bar mx-auto w-full max-w-6xl shrink-0 pt-[env(safe-area-inset-top)] print:hidden">
      <EventHeading name={event.name} onBack={() => navigate(`/e/${slug}`)}
        context={activeTab === "overview" ? undefined : event.event_date
          ? new Date(event.event_date.slice(0,10) + "T12:00:00Z").toLocaleDateString(i18n.language, { dateStyle: "long", timeZone: "UTC" })
          : t("nativeDashboard.noDate")} />
      <EventNavigation tabs={visibleTabs} active={activeTab} onChange={setRequested} />
    </header>
    <GuestEventWarning event={event} />
    {keptSections(visibleTabs, visited.current, activeTab).map(tab => (
      <main key={tab.id} className="event-panel min-h-0 flex-1 overflow-y-auto" data-section={tab.id}
        data-original={["ai", "formbuilder","agencies"].includes(tab.id) || undefined}
        style={{ display: tab.id === activeTab ? undefined : "none" }} aria-hidden={tab.id !== activeTab}>
        <div className="mx-auto w-full max-w-6xl px-5 pt-1 pb-[calc(24px+env(safe-area-inset-bottom))]">
          {renderTabContent(tab.id)}
        </div>
      </main>
    ))}
  </div>;
}
