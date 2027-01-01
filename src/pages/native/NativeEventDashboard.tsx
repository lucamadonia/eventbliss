/**
 * NativeEventDashboard — full native event dashboard shell + Overview screen.
 * Replaces the desktop EventDashboard for native mobile.
 * Route: /e/:slug/dashboard
 *
 */
import { EventHeading, EventNavigation } from "@/components/dashboard/EventNavigation";
import { useAuthContext } from "@/components/auth/auth-context";
import { keptSections, nativeSectionVisible, resolveSection } from "@/lib/event-sections";
import { EventAction } from "@/components/dashboard/EventSurface";
import { useState, useMemo, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { prefetchExpensesV2 } from "@/hooks/expenses";
import NativeEventGuests from "./NativeEventGuests";
import NativeEventSchedule from "./NativeEventSchedule";
import NativeEventExpenses from "./NativeEventExpenses";
import EventExpensesV2 from "@/pages/EventExpensesV2";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";
import NativeResponsesTab from "@/components/native/responses";
import { mergeWithDefaults } from "@/lib/survey-config";
import { MessagesTab } from "@/components/dashboard/MessagesTab";
import {
  ArrowLeft,
  LayoutDashboard,
  MessageSquare,
  Users,
  Calendar,
  Wallet,
  Sparkles,
  Settings,
  Check,
  UserPlus,
  Receipt,
  Clock,
  TrendingUp,
  Vote,
  FileEdit,
  ClipboardCheck,
  Store,
  Loader2,
  AlertCircle,
  Activity,
  ShoppingBag,
  Package,
  ChevronRight,
  XCircle,
  Search,
  LayoutGrid,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useHaptics } from "@/hooks/useHaptics";
import { useEvent, type EventData, type Participant } from "@/hooks/useEvent";
import { useParticipantPermissions } from "@/hooks/useParticipantPermissions";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { hiddenEventTabs } from "@/lib/app-switches";
import { EventSummary } from "@/components/dashboard/EventSummary";
import { calendarDay } from "@/lib/event-list";
import { useEventClock } from "@/hooks/useEventClock";
import { useNativeSchedule } from "@/hooks/useNativeSchedule";
import { eventAgenda, eventFocus, eventPhase, type EventCommands, type GuestTarget } from "@/lib/event-focus";
import appI18n from "@/i18n";
import { GuestEventWarning } from "@/components/dashboard/GuestEventWarning";
import { EventGameCard } from "@/components/dashboard/EventGameCard";
import { supabase } from "@/integrations/supabase/client";
import { AIAssistantTab } from "@/components/dashboard/AIAssistantTab";
import { SettingsTab } from "@/components/dashboard/SettingsTab";
import { FormBuilderTab } from "@/components/dashboard/FormBuilderTab";
import FormStudio from "@/components/formstudio/FormStudio";
import { IdeaBoardTab } from "@/components/ideaboard/IdeaBoardTab";
import { spring, stagger, staggerItem } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useMarketplaceServices } from "@/hooks/useMarketplaceServices";
import {
  useEventBookings,
  useCancelBooking,
  type MarketplaceBooking,
} from "@/hooks/useMarketplaceBookings";


interface ActivityEntry {
  id: string;
  text: string;
  icon: typeof Check;
  time: string;
  color: string;
}

const ACTION_META: Record<string, { icon: typeof Check; color: string; labelKey: string }> = {
  rsvp_confirmed:    { icon: Check,       color: "text-emerald-400", labelKey: "nativeDashboard.activity.rsvpConfirmed" },
  rsvp_declined:     { icon: AlertCircle, color: "text-red-400",     labelKey: "nativeDashboard.activity.rsvpDeclined" },
  survey_response:   { icon: Vote,        color: "text-violet-400",  labelKey: "nativeDashboard.activity.surveyResponse" },
  expense_created:   { icon: Receipt,     color: "text-amber-400",   labelKey: "nativeDashboard.activity.expenseCreated" },
  budget_updated:    { icon: TrendingUp,  color: "text-cyan-400",    labelKey: "nativeDashboard.activity.budgetUpdated" },
  guest_invited:     { icon: UserPlus,    color: "text-blue-400",    labelKey: "nativeDashboard.activity.guestInvited" },
  schedule_updated:  { icon: Calendar,    color: "text-orange-400",  labelKey: "nativeDashboard.activity.scheduleUpdated" },
};

function formatRelativeTime(dateStr: string, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t("nativeDashboard.timeAgo.justNow");
  if (mins < 60) return t("nativeDashboard.timeAgo.minutesAgo", { count: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("nativeDashboard.timeAgo.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return t("nativeDashboard.timeAgo.yesterday");
  if (days < 7) return t("nativeDashboard.timeAgo.daysAgo", { count: days });
  return new Date(dateStr).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function useEventActivities(eventId: string | undefined, t: (key: string, opts?: Record<string, unknown>) => string): ActivityEntry[] {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);

  useEffect(() => {
    if (!eventId) return;

    const fetchActivities = async () => {
      const { data, error } = await supabase
        .from("user_activity_logs")
        .select("id, action_type, action_data, created_at")
        .eq("user_id", eventId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error || !data) return;

      const mapped: ActivityEntry[] = data.map((row) => {
        const meta = ACTION_META[row.action_type];
        const actionData = (row.action_data ?? {}) as Record<string, unknown>;
        const text = meta
          ? t(meta.labelKey, { name: (actionData.name as string) || t("nativeDashboard.guest"), title: (actionData.title as string) || "" })
          : row.action_type.replace(/_/g, " ");
        return {
          id: row.id,
          text,
          icon: meta?.icon || Activity,
          time: formatRelativeTime(row.created_at, t),
          color: meta?.color || "text-muted-foreground",
        };
      });

      setActivities(mapped);
    };

    fetchActivities();
  }, [eventId, t]);

  return activities;
}

/* ------------------------------------------------------------------ */
/*  Tab definitions                                                    */
/* ------------------------------------------------------------------ */

type TabId = "uebersicht" | "gaeste" | "zeitplan" | "ideenboard" | "ausgaben" | "marketplace" | "dienstleister" | "formular" | "antworten" | "nachrichten" | "ki" | "einstellungen";

interface TabDef {
  id: TabId;
  labelKey: string;
  icon: typeof LayoutDashboard;
}

// Ordered along the planning lifecycle: first get people in (form →
// responses → guests), then plan (schedule, expenses, messages, AI),
// then book extras (marketplace, services), settings last.
const TABS: TabDef[] = [
  { id: "uebersicht",    labelKey: "nativeDashboard.tabs.overview",    icon: LayoutDashboard },
  { id: "formular",     labelKey: "nativeDashboard.tabs.form",         icon: FileEdit },
  { id: "antworten",    labelKey: "nativeDashboard.tabs.responses",    icon: ClipboardCheck },
  { id: "gaeste",        labelKey: "nativeDashboard.tabs.guests",       icon: Users },
  { id: "zeitplan",      labelKey: "nativeDashboard.tabs.schedule",     icon: Calendar },
  { id: "ideenboard",    labelKey: "nativeDashboard.tabs.ideaboard",    icon: LayoutGrid },
  { id: "ausgaben",      labelKey: "nativeDashboard.tabs.expenses",     icon: Wallet },
  { id: "nachrichten",  labelKey: "nativeDashboard.tabs.messages",     icon: MessageSquare },
  { id: "ki",            labelKey: "nativeDashboard.tabs.planning",           icon: Sparkles },
  { id: "marketplace",   labelKey: "nativeDashboard.tabs.marketplace",  icon: Store },
  { id: "dienstleister", labelKey: "nativeDashboard.tabs.services",     icon: ShoppingBag },
  { id: "einstellungen", labelKey: "nativeDashboard.tabs.settings",     icon: Settings },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Whole days until the event: negative once it has passed, null without a date. */
function daysUntil(now: number, eventDate: string | null | undefined, timezone?: string): number | null {
  if (!eventDate) return null;
  return (Date.parse(eventDate.slice(0, 10)) - Date.parse(calendarDay(new Date(now), timezone))) / 86400000;
}

/** "Today" is only said about today: a past event and a missing date have their own words. */
function countdownLabel(days: number | null, t: (key: string, opts?: Record<string, unknown>) => string): string {
  if (days === null) return t("nativeDashboard.noDate");
  if (days < 0) return t("nativeDashboard.countdown.past");
  if (days === 0) return t("nativeDashboard.countdown.today");
  if (days === 1) return t("nativeDashboard.countdown.tomorrow");
  return t("nativeDashboard.countdown.inDays", { count: days });
}

type Shortcut = GuestTarget | "add" | "today";

function OverviewTab({ event, participants, activities, onSwitchTab, allowed, canHost, member, answers, now }: {
  event: EventData; participants?: Participant[]; activities: ActivityEntry[];
  onSwitchTab: (tab: TabId, shortcut?: Shortcut) => void; allowed: TabId[];
  canHost: boolean; member: boolean; answers?: number; now: number;
}) {
  const { t } = useTranslation();
  const canListGuests = allowed.includes("gaeste") && !!participants;
  const onGuests = canListGuests ? (target: GuestTarget) => onSwitchTab("gaeste", target) : undefined;
  const today = eventPhase(event, now) === "today";
  const showAgenda = member && today && allowed.includes("zeitplan");
  const { data: agenda } = useNativeSchedule(event.slug, showAgenda);
  const live = useMemo(() => showAgenda && agenda?.eventId === event.id
    ? eventAgenda(event, now, agenda.activities)
    : null, [showAgenda, agenda, event, now]);

  const commands: EventCommands = {};
  if (allowed.includes("zeitplan")) commands.schedule = () => onSwitchTab("zeitplan", today ? "today" : undefined);
  if (allowed.includes("ausgaben")) commands.expenses = () => onSwitchTab("ausgaben");
  if (allowed.includes("antworten")) commands.answers = () => onSwitchTab("antworten");
  if (allowed.includes("formular")) commands.form = () => onSwitchTab("formular");
  if (allowed.includes("nachrichten")) commands.messages = () => onSwitchTab("nachrichten");
  if (onGuests && canHost) {
    commands.invite = () => onGuests("invite");
    commands.invited = () => onGuests("invited");
  }
  const focus = eventFocus(event, now, commands, participants, answers);
  const quickActions = [
    { key: "inviteGuests", icon: UserPlus, tab: "gaeste", skip: focus?.step === "invite" },
    { key: "planActivity", icon: Calendar, tab: "zeitplan", skip: !canHost && focus?.step === "schedule" },
    { key: "addExpense", icon: Receipt, tab: "ausgaben", skip: !canHost && focus?.step === "expenses" },
    { key: "browseMarketplace", icon: Store, tab: "marketplace", skip: false },
  ] as const;
  const actions = quickActions.filter(a => allowed.includes(a.tab) && !a.skip);
  return <div className="space-y-4">
    <GuestEventWarning event={event} />
    <EventSummary event={event} participants={participants} focus={focus} live={live} onGuests={onGuests} />
    {actions.length > 0 && <div className="grid gap-2 min-[365px]:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
      {actions.map(({ key, tab, icon: Icon }) => {
        const direct = canHost && tab !== "marketplace" && (tab !== "gaeste" || canListGuests);
        const shortcut = direct ? tab === "gaeste" ? "invite" : "add" : undefined;
        return <button key={key} type="button" onClick={() => onSwitchTab(tab, shortcut)}
          className="event-card flex min-h-12 items-center gap-2 p-3 text-start text-sm font-semibold hover:bg-muted active:bg-muted min-[365px]:last:odd:col-span-2 lg:last:odd:col-span-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted"><Icon aria-hidden size={19} /></span>
          {direct || tab === "marketplace" ? t(`nativeDashboard.quickActions.${key}`) : t(TABS.find(a => a.id === tab)!.labelKey)}
        </button>;
      })}
    </div>}
    {canHost && <EventGameCard key={event.id} event={event} />}
    {activities.length > 0 && <section className="event-card space-y-3 p-4">
      <h3 className="font-semibold">{t("nativeDashboard.recentActivity")}</h3>
      {activities.map(({ id, text, time, icon: Icon }) => (
        <div key={id} className="flex items-center gap-3 border-t border-border pt-3">
          <Icon size={18} aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-medium">{text}</p>
            <p className="text-xs text-muted-foreground">{time}</p>
          </div>
        </div>
      ))}
    </section>}
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Marketplace Embed Tab                                              */
/* ------------------------------------------------------------------ */

function NativeMarketplaceEmbed({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const categories = [
    { key: "all", filter: "all" },
    { key: "workshop", filter: "workshop" },
    { key: "entertainment", filter: "entertainment" },
    { key: "catering", filter: "catering" },
    { key: "music", filter: "music" },
    { key: "photography", filter: "photography" },
    { key: "venue", filter: "venue" },
    { key: "wellness", filter: "wellness" },
  ];

  const filters = useMemo(() => ({
    category: activeCategory !== "all" ? activeCategory : undefined,
    search: search.trim() || undefined,
  }), [activeCategory, search]);

  const { data, isLoading } = useMarketplaceServices(filters, 1, 20);
  const services = data?.services || [];

  return (
    <motion.div className="space-y-4" variants={stagger} initial="initial" animate="animate">
      {/* Hero CTA */}
      <motion.div variants={staggerItem}>
        <div className="rounded-2xl bg-gradient-to-br from-violet-600/20 via-fuchsia-600/10 to-pink-600/5 border border-violet-500/20 p-5 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.4)]">
            <Store className="w-6 h-6 text-white" />
          </div>
          <h3 className="font-display font-bold text-foreground">{t("nativeDashboard.tabs.marketplace")}</h3>
          <p className="text-xs text-muted-foreground">{t("nativeDashboard.services.openMarketplaceSub")}</p>
        </div>
      </motion.div>

      {/* Search */}
      <motion.div variants={staggerItem}>
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-foreground/[0.06] border border-border focus-within:border-primary/40 transition-colors">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("marketplace.searchPlaceholder")}
            className="flex-1 bg-transparent text-foreground text-sm placeholder:text-muted-foreground/50 outline-none"
          />
        </div>
      </motion.div>

      {/* Category pills */}
      <motion.div variants={staggerItem} className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
        {categories.map((cat) => (
          <button
            key={cat.filter}
            onClick={() => { setActiveCategory(cat.filter); haptics.select(); }}
            className={cn(
              "shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all border",
              activeCategory === cat.filter
                ? "bg-primary/20 text-primary border-primary/40"
                : "bg-foreground/[0.06] text-muted-foreground border-transparent",
            )}
          >
            {t(`marketplace.categories.${cat.key}`, cat.key)}
          </button>
        ))}
      </motion.div>

      {/* Service grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-2xl bg-foreground/[0.06] border border-border h-40 animate-pulse" />
          ))}
        </div>
      ) : services.length > 0 ? (
        <motion.div variants={staggerItem} className="grid grid-cols-2 gap-2.5">
          {services.slice(0, 8).map((s) => (
            <motion.button
              key={s.id}
              whileTap={{ scale: 0.97 }}
              onClick={() => { haptics.light(); navigate(`/marketplace/service/${s.slug}?event_id=${eventId}`); }}
              className="rounded-2xl bg-gradient-to-br from-foreground/[0.08] to-foreground/5 border border-border overflow-hidden text-left"
            >
              <div className="h-20 bg-gradient-to-br from-violet-500/10 to-fuchsia-500/5 overflow-hidden">
                {s.cover_image_url && (
                  <img src={s.cover_image_url} alt={s.title} className="w-full h-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="p-2.5 space-y-1">
                <p className="text-xs font-semibold text-foreground line-clamp-1">{s.title}</p>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">{s.agency_name}</span>
                  <span className="text-xs font-bold text-foreground">{(s.price_cents / 100).toFixed(0)} €</span>
                </div>
              </div>
            </motion.button>
          ))}
        </motion.div>
      ) : (
        <div className="rounded-2xl bg-foreground/[0.06] border border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">{t("marketplace.noResults")}</p>
        </div>
      )}

      {/* View all */}
      {services.length > 0 && (
        <motion.button
          variants={staggerItem}
          whileTap={{ scale: 0.97 }}
          onClick={() => { haptics.medium(); navigate(`/marketplace?event_id=${eventId}`); }}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white text-sm font-bold shadow-[0_0_15px_rgba(139,92,246,0.3)] flex items-center justify-center gap-2"
        >
          <Store className="w-4 h-4" />
          {t("nativeDashboard.services.openMarketplace")}
          <ChevronRight className="w-4 h-4" />
        </motion.button>
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Services Tab (inline)                                              */
/* ------------------------------------------------------------------ */

const STATUS_BADGE_COLORS: Record<string, string> = {
  pending_payment: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  confirmed: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  completed: "bg-foreground/10 text-muted-foreground border-border",
  cancelled_by_customer: "bg-red-500/20 text-red-400 border-red-500/30",
  cancelled_by_agency: "bg-red-500/20 text-red-400 border-red-500/30",
};

const STATUS_LABEL_KEYS: Record<string, string> = {
  pending_payment: "nativeDashboard.services.statusPending",
  confirmed: "nativeDashboard.services.statusConfirmed",
  completed: "nativeDashboard.services.statusCompleted",
  cancelled_by_customer: "nativeDashboard.services.statusCancelled",
  cancelled_by_agency: "nativeDashboard.services.statusCancelled",
};

function NativeServicesTab({ eventId, eventSlug, marketplaceOff }: { eventId: string; eventSlug: string; marketplaceOff: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const { data: bookings, isLoading } = useEventBookings(eventId);
  const cancelBooking = useCancelBooking();
  const bookingList = bookings || [];

  return (
    <motion.div
      className="space-y-4"
      variants={stagger}
      initial="initial"
      animate="animate"
    >
      {/* Open Marketplace CTA — gone while the marketplace is switched off */}
      {!marketplaceOff && (
      <motion.div variants={staggerItem}>
        <motion.button
          whileTap={{ scale: 0.96 }}
          transition={spring.snappy}
          onClick={() => {
            haptics.medium();
            navigate(`/marketplace?event_id=${eventId}`);
          }}
          className="w-full rounded-2xl bg-gradient-to-r from-violet-500 to-purple-600 p-4 flex items-center gap-3 shadow-[0_0_20px_rgba(139,92,246,0.3)]"
        >
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <ShoppingBag className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-sm font-semibold text-white">{t("nativeDashboard.services.openMarketplace")}</p>
            <p className="text-xs text-white/70">{t("nativeDashboard.services.openMarketplaceSub")}</p>
          </div>
          <ChevronRight className="w-5 h-5 text-white/60" />
        </motion.button>
      </motion.div>
      )}

      {/* Booked Services */}
      <motion.div variants={staggerItem} className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">
          {t("nativeDashboard.services.bookedServices")}
        </h3>

        {isLoading ? (
          <div className="rounded-2xl bg-gradient-to-br from-foreground/[0.08] to-foreground/5 backdrop-blur border border-border p-6 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : bookingList.length === 0 ? (
          <div className="rounded-2xl bg-gradient-to-br from-foreground/[0.08] to-foreground/5 backdrop-blur border border-border p-6 text-center">
            <Package className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">{t("nativeDashboard.services.noBookings")}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {bookingList.map((booking) => {
              const statusColor = STATUS_BADGE_COLORS[booking.status] || STATUS_BADGE_COLORS.completed;
              const statusLabel = STATUS_LABEL_KEYS[booking.status] ? t(STATUS_LABEL_KEYS[booking.status]) : booking.status;
              const canCancel = booking.status === "pending_payment" || booking.status === "confirmed";

              return (
                <motion.div
                  key={booking.id}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-2xl bg-gradient-to-br from-foreground/[0.08] to-foreground/5 backdrop-blur border border-border p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {booking.service_title || t("nativeDashboard.services.serviceFallback")}
                      </p>
                      {booking.agency_name && (
                        <p className="text-xs text-muted-foreground">{t("nativeDashboard.services.byAgency", { name: booking.agency_name })}</p>
                      )}
                    </div>
                    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0", statusColor)}>
                      {statusLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(booking.booking_date).toLocaleDateString(appI18n.language, { day: "numeric", month: "short" })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {booking.booking_time}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {booking.participant_count}
                    </span>
                    <span className="font-medium text-foreground ml-auto">
                      {new Intl.NumberFormat(appI18n.language, { style: "currency", currency: "EUR" }).format(booking.total_price_cents / 100)}
                    </span>
                  </div>

                  <div className="flex gap-2 pt-1">
                    {booking.service_slug && (
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          haptics.light();
                          navigate(`/marketplace/service/${booking.service_slug}`);
                        }}
                        className="flex-1 h-8 rounded-xl bg-foreground/10 text-xs font-medium text-foreground flex items-center justify-center"
                      >
                        {t("nativeDashboard.services.details")}
                      </motion.button>
                    )}
                    {canCancel && (
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          haptics.medium();
                          cancelBooking.mutate({ bookingId: booking.id, asAgency: false });
                        }}
                        disabled={cancelBooking.isPending}
                        className="h-8 px-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs font-medium text-red-400 flex items-center gap-1"
                      >
                        <XCircle className="w-3 h-3" />
                        {t("nativeDashboard.services.cancel")}
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export default function NativeEventDashboard() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuthContext();
  return <EventWorkspace key={JSON.stringify([slug, user?.id])} slug={slug} />;
}

function EventWorkspace({ slug }: { slug?: string }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const haptics = useHaptics();
  const [requested, setActiveTab] = useState<TabId>("uebersicht");
  const { search, key, state } = useLocation();
  const visit = state?.eventAreas ?? key;
  const now = useEventClock();
  const sequence = useRef(0);
  const [shortcut, setShortcut] = useState<{ id: number; tab: TabId; target: Shortcut } | null>(null);
  const [agendaJump, setAgendaJump] = useState<{ visit: string; id: number; day: string } | null>(null);
  const agendaDay = new URLSearchParams(search).get('agenda');
  useEffect(() => {
    setShortcut(null);
    setAgendaJump(null);
    if (agendaDay && /^\d{4}-\d{2}-\d{2}$/.test(agendaDay)) setActiveTab('zeitplan');
  }, [visit, agendaDay]);
  // Keep-alive: once a tab has been visited it stays mounted (display:none),
  // so switching back is instant — same pattern as the app's main TabsLayer.
  const visitedTabsRef = useRef<Set<TabId>>(new Set(["uebersicht"]));

  const { enabled: expensesV2Off } = useFeatureFlag("expenses_v2_off");
  const qc = useQueryClient();
  // Form Studio is the DEFAULT editor; the flag is a kill-switch (missing
  // feature_flags row = studio on). Legacy FormBuilderTab stays one flag
  // away as the emergency fallback.
  const { enabled: formStudioOff } = useFeatureFlag("form_studio_off");
  const { event, participants, participantsKnown, responseCount, responseCountKnown, isLoading, errorKind, refetch } = useEvent(slug);
  const activities = useEventActivities(event?.id, t);
  // Areas an admin switched off for the whole app (no release needed).
  const appSwitches = useAppSwitches();
  const hiddenTabs = useMemo(() => hiddenEventTabs(appSwitches), [appSwitches]);
  // Same rules as the web dashboard: organiser tools only for those who may use them.
  const { isOrganizer, permissions, currentParticipant } = useParticipantPermissions(event, participants);
  const visibleTabs = useMemo(() => TABS.filter(tab =>
    nativeSectionVisible(tab.id, hiddenTabs, isOrganizer, permissions)
  ), [isOrganizer, permissions, hiddenTabs]);
  const activeTab = resolveSection(visibleTabs.map(tab => tab.id), requested) ?? "uebersicht";
  visitedTabsRef.current.add(activeTab);
  useEffect(() => {
    if (requested !== activeTab) setActiveTab(activeTab);
  }, [requested, activeTab]);

  useEffect(() => {
    if (shortcut && (shortcut.tab !== activeTab || !isOrganizer && shortcut.target === "add"
        || shortcut.tab === "gaeste" && !participantsKnown)) setShortcut(null);
  }, [shortcut, activeTab, isOrganizer, participantsKnown]);

  const showExpenses = visibleTabs.some(tab => tab.id === "ausgaben");
  useEffect(() => {
    if (showExpenses && !expensesV2Off && event?.id) void prefetchExpensesV2(qc, event.id);
  }, [showExpenses, expensesV2Off, event?.id, qc]);

  // Build stats from responses — for now pass null, AI will work with basic context
  const stats = null;

  const daysUntilEvent = daysUntil(now, event?.event_date, event?.timezone);

  const switchTab = (tab: TabId, target?: Shortcut) => {
    if (!visibleTabs.some(visible => visible.id === tab)) return;
    haptics.select();
    const id = ++sequence.current;
    if (target === "today" && event?.event_date) {
      setAgendaJump({ visit, id, day: event.event_date.slice(0, 10) });
    }
    setShortcut(target && target !== "today" ? { tab, id, target } : null);
    setActiveTab(tab);
  };

  const goBack = () => {
    haptics.light();
    if (window.history.state?.idx === 0) navigate("/my-events", { replace: true });
    else navigate(-1);
  };
  if (isLoading) {
    return (
      <div role="status" className="safe-top mx-auto max-w-6xl space-y-4 px-5">
        <p className="sr-only">{t("nativeDashboard.loading")}</p>
        <div className="h-24 rounded-2xl bg-muted" />
        <div className="h-64 rounded-[28px] bg-muted" />
      </div>
    );
  }

  if (!event) {
    const offline = errorKind === "network";
    return <div className="safe-top native-scroll mx-auto h-full max-w-lg px-5">
      <section role="alert" className="event-card mt-6 space-y-4 p-5">
        <AlertCircle size={28} aria-hidden />
        <h1 className="text-xl font-semibold">{t(offline ? "nativeDashboard.loadError" : "nativeDashboard.notFound")}</h1>
        <p>{t(offline ? "nativeDashboard.loadErrorDesc" : "nativeDashboard.notFoundDesc")}</p>
        {offline && <EventAction onClick={() => void refetch()}>{t("nativeDashboard.retry")}</EventAction>}
        <button type="button" className="block min-h-12" onClick={goBack}>{t("nativeDashboard.back")}</button>
      </section>
    </div>;
  }

  const canInvite = !!(isOrganizer || currentParticipant || event.access_code);
  const canViewResponses = visibleTabs.some(tab => tab.id === "antworten");
  const consume = () => setShortcut(current => current?.id === shortcut?.id ? null : current);
  const addProps = (tab: TabId) => ({
    addRequest: isOrganizer && activeTab === tab && shortcut?.tab === tab && shortcut.target === "add" ? shortcut.id : undefined,
    onAddConsumed: consume,
  });
  const guestRequest = activeTab === "gaeste" && shortcut?.tab === "gaeste" && shortcut.target !== "add" && shortcut.target !== "today"
    ? { id: shortcut.id, target: shortcut.target } : undefined;
  const jump = agendaJump?.visit === visit ? agendaJump : null;
  const renderTabContent = (tabId: TabId) => {
    switch (tabId) {
      case "uebersicht":
        return <OverviewTab event={event} canHost={isOrganizer} member={isOrganizer || !!currentParticipant}
          now={now} participants={participantsKnown ? participants : undefined} activities={activities}
          answers={canViewResponses && responseCountKnown ? responseCount : undefined}
          onSwitchTab={switchTab} allowed={visibleTabs.map(tab => tab.id)} />;
      case "gaeste":
        if (!participantsKnown) return <div role="alert">{t("eventStudio.unavailable")} <button type="button" className="event-filter" onClick={refetch}>{t("common.retry")}</button></div>;
        return <NativeEventGuests eventSlug={slug!} participants={participants} accessCode={event.access_code} onRefetch={refetch}
          guestRequest={guestRequest} onGuestConsumed={consume}
          canManage={visibleTabs.some(tb => tb.id === "einstellungen")} canInvite={canInvite} />;
      case "zeitplan":
        return <NativeEventSchedule eventId={event.id} eventSlug={slug!} eventName={event.name} timezone={event.timezone}
          {...addProps("zeitplan")} agendaDay={jump?.day ?? agendaDay} agendaVisit={jump ? `${visit}-${jump.id}` : visit} canManage={isOrganizer} participants={participants} currency={event.currency || "EUR"}
          canRecordExpense={!expensesV2Off && (isOrganizer || permissions.can_add_expenses)} currentParticipantId={currentParticipant?.id} />;
      case "ideenboard":
        return <IdeaBoardTab event={event} active={activeTab === "ideenboard"} />;
      case "ausgaben":
        return expensesV2Off ? <NativeEventExpenses {...addProps("ausgaben")} eventId={event.id} eventSlug={slug!} currency={event.currency || "EUR"}
          currentParticipantId={currentParticipant?.id} canViewAll={permissions.can_view_all_expenses}
          canAdd={isOrganizer || permissions.can_add_expenses} /> : <EventExpensesV2 {...addProps("ausgaben")} event={event} participants={participants} />;
      case "marketplace":
        return event ? <NativeMarketplaceEmbed eventId={event.id} /> : null;
      case "dienstleister":
        return event ? <NativeServicesTab eventId={event.id} eventSlug={slug!} marketplaceOff={appSwitches.marketplaceOff} /> : null;
      case "formular":
        return event
          ? formStudioOff
            ? <FormBuilderTab event={event} onUpdate={refetch} />
            : <FormStudio event={event} onUpdate={refetch} isActive={activeTab === "formular"} />
          : null;
      case "antworten": {
        if (!event) return null;
        const merged = mergeWithDefaults(event.settings);
        return <NativeResponsesTab eventId={event.id} onInvite={canInvite && participantsKnown && visibleTabs.some(tab => tab.id === "gaeste") ? () => switchTab("gaeste", "invite") : undefined}
          customQuestions={merged.custom_questions ?? []} settings={merged} />;
      }
      case "nachrichten":
        return <MessagesTab event={event} slug={slug!} participants={participantsKnown ? participants : undefined} canViewResponses={canViewResponses}
          responseCount={responseCountKnown && canViewResponses ? responseCount : undefined} />;
      case "ki":
        return event ? <AIAssistantTab event={event} stats={stats} participantCount={participants.length} responseCount={responseCount} /> : null;
      case "einstellungen":
        return <SettingsTab event={event} participants={participants} participantsKnown={participantsKnown} onUpdate={refetch} />;
      default:
        return null;
    }
  };

  return (
    <div className="event-dashboard relative flex h-full flex-col bg-background safe-top">
      <div className="event-bar mx-auto w-full max-w-6xl shrink-0 print:hidden">
        <EventHeading name={event.name} context={daysUntilEvent == null && activeTab === "uebersicht" ? undefined : countdownLabel(daysUntilEvent, t)}
          onBack={goBack} />
        <EventNavigation tabs={visibleTabs} active={activeTab} onChange={switchTab} />
      </div>
      {keptSections(visibleTabs, visitedTabsRef.current, activeTab).map(tb => (
        <div key={tb.id} className="event-panel native-scroll min-h-0 flex-1" data-section={tb.id}
          data-original={["ki","formular","marketplace","dienstleister"].includes(tb.id) || undefined}
          style={{ display: tb.id === activeTab ? undefined : "none" }} aria-hidden={tb.id !== activeTab}>
          <div className="mx-auto w-full max-w-6xl px-5 pt-1 pb-[calc(24px+env(safe-area-inset-bottom))]">
            {renderTabContent(tb.id)}
          </div>
        </div>
      ))}
    </div>
  );
}
