import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlarmClock, Bell, Briefcase, CalendarCheck, Check, ChevronDown, ClipboardList, Copy, Crown,
  ExternalLink, Hand, Heart, Link2, List, Loader2, Mail, MapPin, PenLine, Send, Smile, Sparkles,
  TextQuote, Wallet, Wand2, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useBackGuard } from "@/lib/back-guard";
import { getBaseUrl } from "@/lib/platform";
import { useAuthContext } from "@/components/auth/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { usePremium } from "@/hooks/usePremium";
import { useHaptics } from "@/hooks/useHaptics";
import type { EventData, Participant } from "@/hooks/useEvent";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { EventAction } from "./EventSurface";
import { resolveEventMessage } from "./event-message";

interface MessagesTabProps {
  event: EventData;
  slug: string;
  participants?: Participant[];
  responseCount?: number;
  canViewResponses?: boolean;
}

const phases = ["before", "planning", "confirmed", "after"] as const;
type Phase = typeof phases[number];
const templates: { id: string; category: Phase; icon: LucideIcon }[] = [
  { id: "kickoff", category: "before", icon: Mail },
  { id: "welcome", category: "before", icon: Hand },
  { id: "reminder", category: "before", icon: Bell },
  { id: "deadline", category: "before", icon: AlarmClock },
  { id: "dateConfirmed", category: "planning", icon: CalendarCheck },
  { id: "budget", category: "planning", icon: Wallet },
  { id: "locationShare", category: "planning", icon: MapPin },
  { id: "finalDetails", category: "confirmed", icon: List },
  { id: "packingList", category: "confirmed", icon: ClipboardList },
  { id: "thankYou", category: "after", icon: Heart },
];
const styles = [
  { id: "casual", icon: Smile }, { id: "formal", icon: Briefcase },
  { id: "shorter", icon: TextQuote }, { id: "detailed", icon: List },
  { id: "custom", icon: PenLine },
] as const;
const secondary = "min-h-12 h-auto min-w-0 max-w-full whitespace-normal rounded-2xl";
const dialog = "event-sheet w-[calc(100%-24px)] max-w-xl rounded-[22px] p-4 sm:rounded-[22px] sm:p-6";
const bodyClass = "whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]";

function dateText(value: string | null, language: string, fallback: string) {
  if (!value || Number.isNaN(Date.parse(value))) return fallback;
  // Calendar dates have no UTC offset. Keep them on the same day for every guest.
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat(language, dayOnly
    ? { dateStyle: "full", timeZone: "UTC" }
    : { dateStyle: "long", timeStyle: "short" }).format(new Date(value));
}

export function MessagesTab({ event, slug, participants, responseCount, canViewResponses }: MessagesTabProps) {
  const { t, i18n } = useTranslation();
  const { isPremium } = usePremium();
  const { user } = useAuthContext();
  const haptics = useHaptics();
  const [quickOpen, setQuickOpen] = useState(false);
  useBackGuard(() => { setQuickOpen(false); return true; }, quickOpen);
  const [filter, setFilter] = useState<Phase | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const copiedTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const locale = (i18n.language || "de").split("-")[0];
  const surveyLink = getBaseUrl() + "/e/" + (slug || event.slug);
  const responses = canViewResponses ? responseCount : undefined;
  const { data: overrides, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["message-templates", event.id, locale, user?.id, canViewResponses],
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("message_templates")
        .select("id, template_key, title, content_template, emoji_prefix, sort_order, locale")
        .eq("event_id", event.id).eq("locale", locale).order("sort_order", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const block = event.settings?.locked_block ?? event.locked_block;
  const fixedDate = block && event.settings?.date_blocks?.[block];
  const context = {
    event, surveyLink, participants: participants?.length, responses,
    responseSummary: responses == null ? undefined : t("eventStudio.messages.responses", { value: responses }),
    eventDate: dateText(event.event_date, locale, fixedDate || t("messages.placeholders.dateNotSet")),
    deadline: dateText(event.survey_deadline, locale, t("messages.placeholders.deadlineNotSet")),
    destination: "[" + t("messages.placeholders.destination") + "]",
    meetingPoint: "[" + t("messages.placeholders.meetingPoint") + "]",
    meetingTime: "[" + t("messages.placeholders.meetingTime") + "]",
  };

  function message(id: string) {
    const key = "messages.templates." + id;
    const variant = key + ".byType." + event.event_type;
    const stored = overrides?.find(row => row.template_key === id && row.locale === locale);
    const raw = stored?.content_template || t(i18n.exists(variant) ? variant : key + ".template", { skipInterpolation: true });
    return resolveEventMessage(raw, context);
  }

  async function copy(text: string, id: string, success = "notifications.messageCopied") {
    try {
      await navigator.clipboard.writeText(text);
      window.clearTimeout(copiedTimer.current);
      setCopied(id);
      copiedTimer.current = window.setTimeout(() => setCopied(""), 2000);
      haptics.success();
      // The inline copy action already changes to a tick. Reserve the toast
      // for quick actions so it cannot cover another tab's save button.
      if (id === "link" || id === "code") toast.success(t(success), { duration: 1500 });
    } catch {
      toast.error(t("notifications.errorOccurred"));
    }
  }

  function shareActions(text: string, id: string) {
    return <div className="flex flex-wrap gap-2">
      <EventAction className="flex-auto" aria-live="polite" onClick={() => void copy(text, id)}>
        {copied === id ? <Check size={18} /> : <Copy size={18} />}
        {t(copied === id ? "common.copied" : "eventStudio.messages.copyText")}
      </EventAction>
      <Button className={secondary + " flex-auto"} variant="outline"
        onClick={() => window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer")}>
        <Send />{t("messages.sendViaWhatsApp")}
      </Button>
    </div>;
  }

  return <section className="mx-auto max-w-3xl space-y-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="min-w-0 text-xl font-semibold leading-tight tracking-tight">{t("messages.title")}</h2>
      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" aria-label={t("messages.quickActions.title")}
            className="size-[48px] shrink-0 rounded-2xl p-0 sm:w-auto sm:px-4">
            <Link2 /><span className="hidden sm:inline">{t("messages.quickActions.title")}</span>
          </Button>
        </DialogTrigger>
        <DialogContent className={dialog}>
          <DialogHeader className="pe-12 text-start">
            <DialogTitle>{t("messages.quickActions.title")}</DialogTitle>
            <DialogDescription>{t("messages.proTip.description")}</DialogDescription>
          </DialogHeader>
          <div className="grid min-w-0 gap-2">
            <p className="text-sm font-semibold">{t("messages.surveyLink")}</p>
            <bdi dir="ltr" className="text-sm [overflow-wrap:anywhere]">{surveyLink}</bdi>
            <Button className={secondary} variant="outline" onClick={() => void copy(surveyLink, "link", "notifications.linkCopied")}>
              <Copy />{t("messages.quickActions.copySurveyLink")}
            </Button>
            <Button className={secondary} variant="outline" onClick={() => window.open(surveyLink, "_blank", "noopener,noreferrer")}>
              <ExternalLink />{t("messages.quickActions.openSurvey")}
            </Button>
          </div>
          {event.access_code && <div className="grid min-w-0 gap-2">
            <p className="text-sm font-semibold">{t("messages.accessCode")}</p>
            <bdi dir="ltr">{event.access_code}</bdi>
            <Button className={secondary} variant="outline"
              onClick={() => void copy(event.access_code!, "code", "notifications.codeCopied")}>
              <Copy />{t("messages.quickActions.copyAccessCode")}
            </Button>
          </div>}
        </DialogContent>
      </Dialog>
    </div>

    <div role="group" aria-label={t("common.filter")} className="flex flex-wrap gap-2">
      {[null, ...phases].map(phase => (
        <button key={phase ?? "all"} type="button" className="event-filter" aria-pressed={filter === phase}
          onClick={() => setFilter(phase)}>
          {filter === phase && <Check size={16} aria-hidden />}
          {t(phase ? "messages.categories." + phase : "common.all")}
        </button>
      ))}
    </div>
    {isError && <div role="alert" className="event-card flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
      {t("eventStudio.messages.fallback")}
      <Button variant="outline" className={secondary} disabled={isFetching} onClick={() => void refetch()}>{t("common.retry")}</Button>
    </div>}
    {isPending ? <div role="status" className="space-y-2">
      <span className="sr-only">{t("common.loading")}</span>
      {[0, 1, 2].map(n => <div key={n} className="event-card h-24 bg-muted" />)}
    </div> : <div className="space-y-2">
      {templates.filter(item => !filter || item.category === filter).map(({ id, icon: Icon }) => {
        const open = expanded === id;
        const text = message(id);
        const title = t(`messages.templates.${id}.title`);
        return <article className="event-card" key={id}>
          <h3>
            <button type="button" className="flex min-h-12 w-full items-start gap-3 rounded-[22px] p-4 text-start hover:bg-foreground/5"
              aria-expanded={open} aria-controls={"message-" + id} onClick={() => setExpanded(open ? null : id)}>
              <Icon size={20} className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug">{title}</span>
                <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-foreground/75">
                  {open ? t(`messages.templates.${id}.description`) : text}
                </span>
              </span>
              <ChevronDown size={20} className={open ? "rotate-180" : ""} />
            </button>
          </h3>
          <div id={"message-" + id} hidden={!open}>
            {open && <div className="mx-4 space-y-4 border-t py-4">
              <p dir="auto" className={bodyClass}>{text}</p>
              {shareActions(text, id)}
              {isPremium
                ? <EnhanceDialog key={text} event={event} text={text} template={id}
                    participantCount={participants?.length} share={shareActions} />
                : <Button variant="ghost" className={secondary} onClick={() => toast.info(t("premium.paywall.message_ai"))}>
                    <Crown />{t("messages.ai.enhance")} · {t("premium.badge")}
                  </Button>}
            </div>}
          </div>
        </article>;
      })}
    </div>}
  </section>;
}

interface EnhanceProps {
  event: EventData;
  text: string;
  template: string;
  participantCount?: number;
  share: (text: string, id: string) => ReactNode;
}

function EnhanceDialog({ event, text, template, participantCount, share }: EnhanceProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  useBackGuard(() => { setOpen(false); return true; }, open);
  const [style, setStyle] = useState<typeof styles[number]["id"]>("casual");
  const [instruction, setInstruction] = useState("");
  const [enhanced, setEnhanced] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);

  async function enhance() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: {
          type: "message_enhance",
          context: {
            event_type: event.event_type,
            honoree_name: event.honoree_name,
            participant_count: participantCount,
            original_text: text,
            enhancement_type: style,
            custom_instruction: style === "custom" ? instruction : undefined,
            template_type: template,
            language: i18n.language || event.locale || "de",
            event_name: event.name,
            event_description: event.description || undefined,
          },
        },
      });
      if (error || !data?.success || typeof data.response !== "string" || !data.response.trim()) {
        setFailed(true);
      } else {
        setEnhanced(data.response);
      }
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button variant="ghost" className={secondary}><Wand2 />{t("messages.ai.enhance")}</Button>
    </DialogTrigger>
    <DialogContent className={dialog}>
      <DialogHeader className="pe-12 text-start">
        <DialogTitle>{t("messages.ai.dialogTitle")}</DialogTitle>
        <DialogDescription>{t("messages.ai.dialogDescription")}</DialogDescription>
      </DialogHeader>
      <fieldset className="min-w-0" disabled={busy}>
        <legend className="mb-2 text-sm font-semibold">{t("messages.ai.selectStyle")}</legend>
        <div className="flex flex-wrap gap-2">
          {styles.map(({ id, icon: Icon }) =>
            <button type="button" className="event-filter" key={id}
              aria-pressed={style === id} onClick={() => setStyle(id)}>
              {style === id ? <Check size={16} /> : <Icon size={16} />}{t(`messages.ai.${id}`)}
            </button>
          )}
        </div>
        {style === "custom" && <label className="mt-4 block text-sm font-semibold">
          {t("messages.ai.customPrompt")}
          <Textarea placeholder={t("messages.ai.customPlaceholder")} value={instruction}
            onChange={e => setInstruction(e.target.value)} className="event-field mt-2 min-h-24 font-normal" />
        </label>}
      </fieldset>
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center gap-2 text-sm font-semibold">
          <ChevronDown size={16} />{t("messages.ai.originalText")}
        </summary>
        <p dir="auto" className={bodyClass}>{text}</p>
      </details>
      {failed && <p role="alert" className="text-sm">{t("messages.ai.error")}</p>}
      <Button variant={enhanced ? "outline" : "default"} className={secondary}
        onClick={() => void enhance()} disabled={busy || (style === "custom" && !instruction.trim())}>
        {busy ? <Loader2 className="motion-safe:animate-spin" /> : <Sparkles />}
        {t(busy ? "messages.ai.enhancing" : "messages.ai.generateButton")}
      </Button>
      {enhanced && <div className="min-w-0 space-y-4">
        <h3 role="status" className="text-sm font-semibold">{t("messages.ai.result")}</h3>
        <p dir="auto" className={bodyClass}>{enhanced}</p>
        {share(enhanced, template + "-enhanced")}
      </div>}
    </DialogContent>
  </Dialog>;
}
