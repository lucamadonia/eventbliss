import { useMemo, useState, useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { Search, UserPlus, Copy, Check, Mail, Shield, Link2, Hash, Ellipsis, CircleHelp, Clock, X, Users, ListFilter, ChevronDown } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { spring } from "@/lib/motion";
import { getBaseUrl } from "@/lib/platform";
import { useBackGuard } from "@/lib/back-guard";
import { filterGuests } from "@/lib/event-list";
import { type Participant } from "@/hooks/useEvent";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { EventSurface, EventAction, EventMetricLinks } from "@/components/dashboard/EventSurface";
import { ParticipantRemoval } from "@/components/dashboard/ParticipantRemoval";

type GuestFilter = Participant["status"] | "all";

interface NativeEventGuestsProps {
  eventSlug: string;
  participants: Participant[];
  accessCode?: string | null;
  onRefetch: () => void;
  canManage: boolean;
  canInvite: boolean;
  guestRequest?: { id: number; target: GuestFilter | "invite" };
  onGuestConsumed?: () => void;
}

const GUEST_PAGE_SIZE = 30;
const statuses = {
  confirmed: { icon: Check, color: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" },
  maybe: { icon: CircleHelp, color: "bg-amber-500/10 text-amber-900 dark:text-amber-200" },
  declined: { icon: X, color: "bg-red-500/10 text-red-800 dark:text-red-300" },
  invited: { icon: Clock, color: "bg-muted text-foreground" },
};

function GuestRow({ guest, canManage, onRefetch }: {
  guest: Participant; canManage: boolean; onRefetch: () => void;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const haptics = useHaptics();
  const role = guest.role === "organizer";
  const actions = !!guest.email || (canManage && !role);
  const status = statuses[guest.status];
  const toggle = () => { setExpanded(!expanded); haptics.light(); };

  return <li className="event-card overflow-hidden">
    <motion.div drag={actions ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }} dragElastic={reduced ? 0 : .18} dragMomentum={false}
      transition={reduced ? {duration: 0} : spring.snappy}
      onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 48) toggle(); }}
      className="flex items-center gap-[12px] p-[12px]">
      <span className="grid size-[40px] shrink-0 place-items-center rounded-full bg-muted font-semibold" aria-hidden>
        {guest.avatar_url ? <img className="size-full rounded-full object-cover" alt="" src={guest.avatar_url} /> : guest.name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight"><bdi>{guest.name}</bdi></p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            {role && <Shield size={14} aria-hidden />}{t(role ? "nativeGuests.organizer" : "nativeGuests.guestRole")}
          </span>
          {status && <span className={`event-status ${status.color}`}>
            <status.icon size={14} aria-hidden />{t(`nativeGuests.status.${guest.status}`)}
          </span>}
        </div>
      </div>
      {actions && <button type="button" className="grid size-[48px] shrink-0 place-items-center rounded-2xl hover:bg-muted"
        aria-label={t("eventStudio.actions", { name: guest.name })} aria-expanded={expanded} onClick={toggle}>
        <Ellipsis size={21} aria-hidden />
      </button>}
    </motion.div>
    {actions && expanded && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
      {guest.email && <a className="inline-flex min-h-12 min-w-0 items-center gap-2 text-sm underline"
        href={`mailto:${encodeURIComponent(guest.email).replace("%40", "@")}`}><Mail size={18} aria-hidden />{guest.email}</a>}
      {canManage && !role && <ParticipantRemoval participant={guest} onUpdate={onRefetch} showLabel />}
    </div>}
  </li>;
}

function GuestInvitation({ eventSlug, accessCode, open, onOpenChange }: Pick<NativeEventGuestsProps, "eventSlug" | "accessCode"> & {
  open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState("");
  const haptics = useHaptics();
  const changeOpen = (next: boolean) => { setCopied(""); onOpenChange(next); };
  useBackGuard(() => { changeOpen(false); return true; }, open);
  const link = `${getBaseUrl()}/e/${eventSlug}`;
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      haptics.success();
    } catch { setCopied("error"); haptics.error(); }
  }

  return <Sheet open={open} onOpenChange={changeOpen}>
    <SheetTrigger asChild>
      <EventAction><UserPlus size={20} aria-hidden />{t("nativeGuests.inviteGuests")}</EventAction>
    </SheetTrigger>
    <SheetContent side="bottom" aria-describedby={undefined} className="event-sheet mx-auto max-w-xl rounded-t-[28px] bg-background px-5">
      <SheetTitle className="mb-4 pe-12 text-start text-xl">{t("nativeGuests.inviteGuests")}</SheetTitle>
      {[link, accessCode].map((value, i) => value && <button type="button" key={value} onClick={() => void copy(value)}
        className="event-card mt-2 flex min-h-12 w-full items-center gap-3 p-4 text-start">
        {i === 0 ? <Link2 aria-hidden /> : <Hash aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t(i === 0 ? "nativeGuests.inviteLink" : "nativeGuests.eventCode")}</span>
          <bdi className="block text-sm">{value}</bdi>
        </span>
        {copied === value ? <Check aria-hidden /> : <Copy aria-hidden />}
      </button>)}
      <p role="status" className="mt-3 min-h-6 text-sm">
        {copied === "error" ? t("eventStudio.copyError") : copied && t("common.copied")}
      </p>
    </SheetContent>
  </Sheet>;
}

export default function NativeEventGuests({
  eventSlug, participants, accessCode, onRefetch, canManage, canInvite, guestRequest, onGuestConsumed,
}: NativeEventGuestsProps) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GuestFilter>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const filtered = useMemo(() => {
    const matches = filterGuests(participants, search);
    return filter === "all" ? matches : matches.filter(guest => guest.status === filter);
  }, [participants, search, filter]);
  const [limit, setLimit] = useState(GUEST_PAGE_SIZE);
  const root = useRef<HTMLDivElement>(null);
  const lastRequest = useRef<number | null>(null);
  const searchControl = useRef<HTMLInputElement>(null);
  const filterControl = useRef<HTMLSelectElement>(null);
  const sentinel = useRef<HTMLButtonElement>(null);
  const more = limit < filtered.length;

  // Only an explicit overview action should change a kept-alive list.
  useLayoutEffect(() => {
    if (!canInvite) setInviteOpen(false);
    if (!guestRequest || lastRequest.current === guestRequest.id) return;
    lastRequest.current = guestRequest.id;
    if (guestRequest.target === "invite") {
      if (canInvite) setInviteOpen(true);
    } else {
      setFilter(guestRequest.target);
      setLimit(GUEST_PAGE_SIZE);
      filterControl.current?.focus({ preventScroll: true });
    }
    const panel = root.current?.closest(".event-panel");
    if (panel) panel.scrollTop = 0;
    onGuestConsumed?.();
  }, [guestRequest, onGuestConsumed, canInvite]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !more || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setLimit(n => n + GUEST_PAGE_SIZE);
    }, { rootMargin: "200px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [limit, more]);

  const count = (status: Participant["status"]) => participants.filter(p => p.status === status).length;
  const confirmed = count("confirmed");
  const query = (value: string) => { setSearch(value); setLimit(GUEST_PAGE_SIZE); };
  const filterLabel = (key: GuestFilter) => key === "all" ? t("eventStudio.smart.allGuests") : t(`nativeGuests.status.${key}`);
  const clearSearch = () => {
    query("");
    searchControl.current?.focus({ preventScroll: true });
  };
  const reset = () => {
    if (filter === "all") return clearSearch();
    query("");
    setFilter("all");
    filterControl.current?.focus({ preventScroll: true });
  };
  return <div ref={root} className="space-y-4">
    <EventSurface icon={Users}
      title={participants.length ? <><span className="event-accent">{confirmed.toLocaleString(i18n.language)}</span> {t(confirmed === 1 ? "nativeGuests.status.confirmed" : "nativeDashboard.confirmed")}</> : t("nativeGuests.noGuests")}
      context={!participants.length && canInvite ? t("nativeGuests.noGuestsDesc") : undefined}
      action={canInvite && <GuestInvitation eventSlug={eventSlug} accessCode={accessCode} open={inviteOpen} onOpenChange={setInviteOpen} />}>
      {participants.length > 0 && <EventMetricLinks items={(["maybe","declined","invited"] as const).map(key => ({
        label: t(`nativeGuests.status.${key}`), value: count(key).toLocaleString(i18n.language),
        pressed: filter === key,
        open: () => { setFilter(filter === key ? "all" : key); setLimit(GUEST_PAGE_SIZE); },
      }))} />}
    </EventSurface>
    {participants.length > 0 && <>
      <div className="flex flex-wrap gap-[8px]">
        <div className="relative min-w-0 flex-[2_1_11.5rem]">
          <Search className="pointer-events-none absolute start-[14px] top-1/2 -translate-y-1/2" size={18} aria-hidden />
          <input ref={searchControl} type="search" className={`event-field h-full !ps-[40px] [&::-webkit-search-cancel-button]:hidden ${search ? "!pe-[48px]" : "!pe-[12px]"}`}
            aria-label={t("nativeGuests.searchPlaceholder")} placeholder={t("nativeGuests.searchPlaceholder")}
            value={search} onChange={e => query(e.target.value)} />
          {search && <button className="absolute end-0 top-0 grid h-full w-[48px] place-items-center" type="button"
            aria-label={t("native.events.clearSearch")} onClick={clearSearch}><X size={18} aria-hidden /></button>}
        </div>
        <label className={`relative flex min-h-[48px] min-w-0 flex-auto items-center justify-center gap-[8px] rounded-2xl border px-[12px] py-[8px] text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 ${filter === "all" ? "border-border bg-card text-card-foreground" : "border-[var(--studio-ink)] bg-[var(--studio-cta)] text-[var(--studio-ink)]"}`}>
          <ListFilter size={17} aria-hidden className="shrink-0" />
          <span aria-hidden>{filterLabel(filter)}{(filter !== "all" || search.trim()) && ` · ${filtered.length.toLocaleString(i18n.language)}`}</span>
          <ChevronDown size={16} aria-hidden className="shrink-0" />
          <select ref={filterControl} className="absolute -inset-px h-[calc(100%+2px)] w-[calc(100%+2px)] cursor-pointer text-base opacity-0"
            aria-label={t("eventStudio.smart.filterStatus")} value={filter}
            onChange={e => { setFilter(e.target.value as GuestFilter); setLimit(GUEST_PAGE_SIZE); }}>
            {(["all", "confirmed", "maybe", "declined", "invited"] as const).map(key =>
              <option key={key} value={key}>{filterLabel(key)}</option>)}
          </select>
        </label>
      </div>
      <span className="sr-only" role="status">{t("eventStudio.guestCount")} · {filtered.length.toLocaleString(i18n.language)}</span>
      {filtered.length === 0 ? <div className="event-card space-y-2 p-5 text-center">
        <h3 className="font-semibold">{t("nativeGuests.noResults")}</h3>
        {search.trim() && <p className="text-sm">{t("nativeGuests.noResultsFor", { query: search.trim() })}</p>}
        <button type="button" className="event-filter" onClick={reset}>
          {t(filter === "all" ? "native.events.clearSearch" : "eventStudio.smart.reset")}
        </button>
      </div> : <ul className="grid gap-2 md:grid-cols-2 md:items-start">
        {filtered.slice(0,limit).map(guest => <GuestRow key={guest.id} guest={guest} canManage={canManage} onRefetch={onRefetch} />)}
      </ul>}
      {more && <button type="button" ref={sentinel} className="event-filter" onClick={() => setLimit(n => n + GUEST_PAGE_SIZE)}>{t("eventStudio.more")}</button>}
    </>}
  </div>;
}
