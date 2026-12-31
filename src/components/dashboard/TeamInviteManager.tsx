import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Check, CheckCircle, ChevronDown, Clock, Copy, Link2, Loader2, Pencil, Shield, ShieldCheck, UserPlus, XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Participant, DashboardPermissions } from "@/hooks/useEvent";
import { getBaseUrl } from "@/lib/platform";
import { useBackGuard } from "@/lib/back-guard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ParticipantRemoval } from "./ParticipantRemoval";
import { SettingSwitch } from "./SettingSwitch";
import { EventAction } from "./EventSurface";

interface TeamInviteManagerProps {
  eventSlug: string;
  eventId: string;
  participants: Participant[];
  onUpdate: () => void;
}

const defaultPermissions: DashboardPermissions = {
  can_view_responses: false,
  can_add_expenses: true,
  can_view_all_expenses: false,
  can_edit_settings: false,
};

const permissionLabels: Record<keyof DashboardPermissions, string> = {
  can_view_responses: "dashboard.team.permissions.viewResponses",
  can_add_expenses: "dashboard.team.permissions.addExpenses",
  can_view_all_expenses: "dashboard.team.permissions.viewAllExpenses",
  can_edit_settings: "dashboard.team.permissions.editSettings",
};

const secondary = "min-h-[48px] h-auto max-w-full whitespace-normal rounded-2xl";

export function TeamInviteManager({ participants, ...context }: TeamInviteManagerProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<string | null>(null);
  return <section className="event-card space-y-4 p-[16px]">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-lg font-semibold leading-tight tracking-tight">
        <Shield size={20} />{t("dashboard.team.title")}
      </h2>
      <TeamMemberDialog eventId={context.eventId} onUpdate={context.onUpdate} />
    </div>
    <p className="text-sm leading-relaxed text-foreground/75">{t("dashboard.team.description")}</p>
    <p className="text-sm font-semibold">{t("eventStudio.messages.teamHint")}</p>

    {participants.length ? <ul className="divide-y border-t">
      {participants.map(person => <TeamMember key={person.id} person={person} {...context}
        expanded={expanded === person.id} onExpand={open => setExpanded(open ? person.id : null)} />)}
    </ul> : <p className="text-sm">{t("nativeGuests.noGuests")}</p>}
  </section>;
}

interface MemberProps extends Omit<TeamInviteManagerProps, "participants"> {
  person: Participant;
  expanded: boolean;
  onExpand: (value: boolean) => void;
}

function TeamMember({ person, eventSlug, eventId, onUpdate, expanded, onExpand }: MemberProps) {
  const { t } = useTranslation();
  const access = !!person.can_access_dashboard;
  const permissions = person.dashboard_permissions ?? defaultPermissions;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(""), 2000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function save(change: { access: boolean } | { grant: keyof DashboardPermissions; value: boolean } | { copy: string }) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setFeedback("");
    let copying = "copy" in change;
    try {
      if ("copy" in change) {
        const link = getBaseUrl() + "/e/" + eventSlug + "/claim/" + change.copy;
        await navigator.clipboard.writeText(link);
        copying = false;
        setFeedback("notifications.linkCopied");
        if (person.invite_sent_at) return;
      }

      // Each change takes effect immediately on this participant. Serialize
      // updates per row so two writes cannot replace one another's permissions.
      const fields = "copy" in change
        ? { invite_sent_at: new Date().toISOString() }
        : "access" in change
          ? { can_access_dashboard: change.access, dashboard_permissions: change.access ? { ...permissions } : null }
          : { dashboard_permissions: { ...permissions, [change.grant]: change.value } };
      const { error } = await supabase.from("participants").update(fields).eq("id", person.id);
      if (error) throw error;
      await onUpdate();
      if (!("copy" in change)) setFeedback("common.saved");
    } catch {
      setError(copying ? "eventStudio.copyError" : "native.events.actionError");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const StatusIcon = !access ? XCircle : person.invite_claimed_at ? CheckCircle : person.invite_sent_at ? Clock : Link2;
  const status = !access ? "noAccess" : person.invite_claimed_at ? "activated" : person.invite_sent_at ? "invited" : "ready";
  const accessibleName = t("eventStudio.messages.teamAccess") + " · " + person.name;
  return <li className="space-y-2 py-4" aria-busy={busy}>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <div className="min-w-0 max-w-full space-y-1">
        <h3 className="flex items-center gap-2 font-semibold leading-snug">
          {person.role === "organizer" && <>
            <ShieldCheck size={18} /><span className="sr-only">{t("common.organizer")}</span>
          </>}
          <bdi>{person.name}</bdi>
        </h3>
        <span className="event-status bg-muted">
          <StatusIcon size={16} aria-hidden />{t(`dashboard.team.status.${status}`)}
        </span>
      </div>
      <div className="flex max-w-full flex-wrap items-center">
        <TeamMemberDialog participant={person} eventId={eventId} onUpdate={onUpdate} />
        <ParticipantRemoval participant={person} onUpdate={onUpdate} />
      </div>
    </div>
    <SettingSwitch id={"seat-access-" + person.id} label={t("eventStudio.messages.teamAccess")} aria-label={accessibleName}
      checked={access} disabled={busy} onCheckedChange={enabled => void save({ access: enabled })} />

    {access && <Collapsible open={expanded} onOpenChange={onExpand}>
      <div className="flex flex-wrap gap-2">
        {person.invite_token && <Button variant="outline" className={secondary} disabled={busy}
          aria-label={t("common.copyLink") + " · " + person.name}
          onClick={() => void save({ copy: person.invite_token! })}>
          <Copy />{t("common.copyLink")}
        </Button>}
        <CollapsibleTrigger asChild>
          <Button variant="outline" className={secondary}
            aria-label={t("eventStudio.messages.permissions") + " · " + person.name}>
            {t("eventStudio.messages.permissions")}<ChevronDown className={expanded ? "rotate-180" : ""} />
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="mt-2 grid min-w-0 gap-x-6 rounded-2xl bg-muted/50 px-[12px] sm:grid-cols-2">
        {(Object.keys(permissionLabels) as (keyof DashboardPermissions)[]).map(key =>
          <SettingSwitch key={key} id={"seat-" + person.id + "-" + key} label={t(permissionLabels[key])}
            aria-label={t(permissionLabels[key]) + " · " + person.name}
            checked={!!permissions[key]} disabled={busy}
            onCheckedChange={value => void save({ grant: key, value })} />)}
      </CollapsibleContent>
    </Collapsible>}
    {error && <p role="alert" className="text-sm font-semibold">{t(error)}</p>}
    {feedback && <p role="status" className="flex items-center gap-2 text-sm"><Check size={16} />{t(feedback)}</p>}
  </li>;
}

interface EditorProps extends Pick<TeamInviteManagerProps, "eventId" | "onUpdate"> {
  participant?: Participant;
}

function TeamMemberDialog({ eventId, onUpdate, participant }: EditorProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Participant["role"]>("guest");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const inFlight = useRef(false);

  useBackGuard(() => { if (!inFlight.current) setOpen(false); return true; }, open);
  const title = participant ? t("common.edit") + " · " + participant.name : t("dashboard.team.addParticipant");
  const nameId = participant ? "team-name-" + participant.id : "participantName";

  function changeDialog(value: boolean) {
    if (inFlight.current) return;
    if (value) {
      if (participant) setName(participant.name);
      setSuccess("");
      setError("");
    }
    setOpen(value);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    if (!name.trim()) {
      setError(t("dashboard.team.nameRequired"));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const { error } = participant
        ? await supabase.from("participants").update({ name: name.trim() }).eq("id", participant.id)
        : await supabase.from("participants").insert({
            event_id: eventId, name: name.trim(), email: email.trim() || null, role, status: "invited",
          });
      if (error) throw error;
      setSuccess(participant ? t("common.saved") : t("dashboard.team.participantAdded", { name: name.trim() }));
      setOpen(false);
      setName("");
      setEmail("");
      setRole("guest");
      onUpdate();
    } catch {
      setError(t(participant ? "native.events.actionError" : "dashboard.team.addError"));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={changeDialog}>
    <DialogTrigger asChild>
      {participant
        ? <Button variant="ghost" aria-label={title} className="size-[48px] scroll-mb-28 rounded-2xl p-0"><Pencil /></Button>
        : <Button variant="outline" className={secondary}><UserPlus />{title}</Button>}
    </DialogTrigger>
    <span role="status" className="sr-only">{success}</span>
    <DialogContent className="event-sheet w-[calc(100%-24px)] min-w-0 rounded-[22px] p-[16px] sm:rounded-[22px]">
      <DialogHeader className="pe-[48px] text-start">
        <DialogTitle className="leading-tight">{title}</DialogTitle>
        <DialogDescription>{t(participant ? "dashboard.team.participantName" : "dashboard.team.addParticipantDesc")}</DialogDescription>
      </DialogHeader>
      <form className="min-w-0 space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor={nameId}>{t("dashboard.team.participantName")}</Label>
          <Input className="event-field" id={nameId} autoFocus required value={name}
            disabled={busy} onChange={e => setName(e.target.value)} />
        </div>
        {!participant && <>
          <div className="space-y-2">
            <Label htmlFor="participantEmail">{t("dashboard.team.participantEmail")}</Label>
            <Input className="event-field" id="participantEmail" type="email"
              disabled={busy} value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="participantRole">{t("dashboard.team.participantRole")}</Label>
            <Select value={role} onValueChange={(v: Participant["role"]) => setRole(v)} dir={i18n.dir()} disabled={busy}>
              <SelectTrigger id="participantRole" className="event-field h-auto py-2 text-start [&>span]:line-clamp-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem className="min-h-12" value="guest">{t("dashboard.team.roles.guest")}</SelectItem>
                <SelectItem className="min-h-12" value="organizer">{t("dashboard.team.roles.organizer")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>}
        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <EventAction type="submit" className="flex-auto" disabled={busy}>
            {busy && <Loader2 className="motion-safe:animate-spin" size={18} />}
            {t(participant ? "common.save" : "dashboard.team.addButton")}
          </EventAction>
          <Button variant="outline" type="button" className={secondary} disabled={busy}
            onClick={() => changeDialog(false)}>{t("common.cancel")}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
