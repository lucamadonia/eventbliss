import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Check, Clock, Coins, Eye, Loader2, Lock, Save, Unlock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useHaptics } from "@/hooks/useHaptics";
import { edgeHeaders } from "@/lib/edge";
import { currencies } from "@/lib/currencies";
import { Button } from "@/components/ui/button";
import { SettingSwitch } from "./SettingSwitch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { EventData, Participant } from "@/hooks/useEvent";
import { TeamInviteManager } from "./TeamInviteManager";
import { EventAction } from "./EventSurface";
import {
  deadlineInput, readEventSettings, settingsChanged, settingsRequest, type SettingsDraft,
} from "./event-settings";

interface SettingsTabProps {
  event: EventData;
  participants: Participant[];
  participantsKnown?: boolean;
  onUpdate: () => void;
}

const publicOptions = [
  "overview", "planner", "schedule", "messages", "responses", "destination", "ideas", "agencies", "expenses",
];
const titleClass = "flex items-center gap-2 text-lg font-semibold leading-tight tracking-tight";
const note = "text-sm leading-relaxed text-foreground/75";
const fieldClass = "event-field h-auto scroll-mb-28 py-2 text-start [&>span]:line-clamp-none";
const selectMenu = "max-h-[min(60dvh,var(--radix-select-content-available-height))] max-w-[calc(100vw-32px)] rounded-2xl";

export function SettingsTab(props: SettingsTabProps) {
  return <SettingsForm key={props.event.id} {...props} />;
}

function SettingsForm({ event, participants, participantsKnown = true, onUpdate }: SettingsTabProps) {
  const { t, i18n } = useTranslation();
  const haptics = useHaptics();
  const remote = useMemo(() => readEventSettings(event), [event]);
  const [saved, setSaved] = useState(remote);
  const [edits, setEdits] = useState<Partial<SettingsDraft>>({});
  const [saving, setSaving] = useState<"settings" | "block" | null>(null);
  const [failure, setFailure] = useState<"saveFailed" | "lockFailed" | "readOnly" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const inFlight = useRef(false);
  const currencyNames = useMemo(() => new Intl.DisplayNames(i18n.language, { type: "currency" }), [i18n.language]);

  // Team changes can refresh the event while the form is open. Retain the
  // user's changes and pick up current server values for untouched fields.
  useEffect(() => { setSaved(remote); }, [remote]);
  useEffect(() => {
    if (!confirmed) return;
    const timer = window.setTimeout(() => setConfirmed(false), 2500);
    return () => window.clearTimeout(timer);
  }, [confirmed]);
  const draft = { ...saved, ...edits };
  const dirty = settingsChanged(saved, draft);
  const dateBlocks = event.settings?.date_blocks ?? {};
  const locked = draft.formLocked;
  const savingBlock = saving === "block";
  const busy = saving !== null;

  function edit(changes: Partial<SettingsDraft>) {
    setFailure(null);
    setConfirmed(false);
    setEdits(prev => {
      const updated = { ...prev, ...changes };
      for (const key of Object.keys(changes) as (keyof SettingsDraft)[]) {
        if (saved[key] === updated[key]) delete updated[key];
      }
      if (!settingsChanged(saved, { ...saved, ...updated })) return {};
      return updated;
    });
  }

  async function submit(lock?: string) {
    if (inFlight.current || (!lock && !dirty)) return;
    inFlight.current = true;
    setConfirmed(false);
    setSaving(lock ? "block" : "settings");
    setFailure(null);
    try {
      const response = await fetch(import.meta.env.VITE_SUPABASE_URL + "/functions/v1/update-event-settings", {
        method: "POST",
        headers: await edgeHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(settingsRequest(event.id, draft, lock)),
      });
      if (response.status === 401 || response.status === 403) {
        setFailure("readOnly");
        return;
      }
      if (!response.ok || !(await response.json()).success) throw new Error("Settings update failed");

      if (lock) {
        setSaved(prev => ({ ...prev, formLocked: true, lockedBlock: lock }));
        setEdits(prev => {
          const rest = { ...prev };
          delete rest.formLocked;
          delete rest.lockedBlock;
          return rest;
        });
      } else {
        setSaved(draft);
        setEdits({});
        setConfirmed(true);
      }
      haptics.success();
      onUpdate();
    } catch {
      setFailure(lock ? "lockFailed" : "saveFailed");
    } finally {
      inFlight.current = false;
      setSaving(null);
    }
  }

  return <div className="mx-auto max-w-4xl space-y-4 pb-2 [overflow-wrap:anywhere]">
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <section className="event-card space-y-4 p-[16px]">
          <h2 className={titleClass}>
            {locked ? <Lock size={20} /> : <Unlock size={20} />}
            {t(locked ? "dashboard.settings.formStatus.locked" : "dashboard.settings.formStatus.open")}
          </h2>
          <div>
            <SettingSwitch id="event-form-lock" label={t("dashboard.settings.formStatus.lockForm")}
              aria-describedby="event-lock-info" disabled={busy} checked={locked}
              onCheckedChange={formLocked => edit({ formLocked })} />
            <p id="event-lock-info" className={note}>{t("dashboard.settings.formStatus.lockFormDesc")}</p>
          </div>
          <div className="space-y-2 border-t pt-4">
            <Label className="flex items-center gap-2 font-semibold leading-snug" htmlFor="event-deadline">
              <Clock size={16} />{t("dashboard.settings.deadline")}
            </Label>
            <input id="event-deadline" type="datetime-local" disabled={busy} aria-describedby="event-deadline-note"
              value={deadlineInput(draft.deadline)}
              onChange={e => {
                const value = e.currentTarget.value;
                if (!value || Number.isFinite(Date.parse(value))) edit({ deadline: value ? new Date(value).toISOString() : "" });
              }}
              className="event-field native-event-date block max-w-full scroll-mb-32 appearance-none [color-scheme:light] dark:[color-scheme:dark]" />
            <p className={note} id="event-deadline-note">
              {t("dashboard.settings.deadlineDesc")} {t("eventStudio.messages.localTime")}.
            </p>
          </div>
        </section>

        <section className="event-card space-y-2 p-4">
          <h2 id="event-date-title" className={titleClass}>
            <Calendar size={20} />{t("dashboard.settings.setDate")}
            {savingBlock && <Loader2 className="motion-safe:animate-spin" size={18} />}
          </h2>
          {draft.lockedBlock ? <>
            <p className="text-sm font-semibold" role="status">{t("dashboard.settings.blockLocked", { block: draft.lockedBlock })}</p>
            <p className={note}>{dateBlocks[draft.lockedBlock]}</p>
            <Button className="h-auto min-h-12 max-w-full whitespace-normal rounded-2xl" variant="outline"
              disabled={busy} onClick={() => edit({ lockedBlock: "", formLocked: false })}>
              {t("dashboard.settings.changeDate")}
            </Button>
          </> : Object.keys(dateBlocks).length > 0 ? <>
            <p id="event-date-hint" className={note}>{t("eventStudio.messages.lockHint")}</p>
            <Select value="" onValueChange={value => void submit(value)} disabled={busy} dir={i18n.dir()}>
              <SelectTrigger aria-labelledby="event-date-title" aria-describedby="event-date-hint" className={fieldClass}>
                <SelectValue placeholder={t("dashboard.settings.selectBlock")} />
              </SelectTrigger>
              <SelectContent className={selectMenu}>
                {Object.entries(dateBlocks).map(([key, label]) => (
                  <SelectItem className="min-h-12 [overflow-wrap:anywhere]" key={key} value={key}>
                    {t("dashboard.schedule.block")} {key} · {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </> : <p className={note}>{t("eventStudio.messages.noDates")}</p>}
          {failure === "lockFailed" && <p role="alert" className="text-sm font-semibold">{t("eventStudio.messages.lockFailed")}</p>}
        </section>

        <section className="event-card space-y-2 p-4">
          <h2 id="event-currency" className={titleClass}><Coins size={20} />{t("dashboard.settings.currency.title")}</h2>
          <Select value={draft.currency} onValueChange={currency => edit({ currency })} disabled={busy} dir={i18n.dir()}>
            <SelectTrigger className={fieldClass} aria-labelledby="event-currency">
              <SelectValue placeholder={draft.currency} />
            </SelectTrigger>
            <SelectContent className={selectMenu}>
              {currencies.map(curr => <SelectItem className="min-h-12" value={curr.code} key={curr.code}>
                {curr.code} · {currencyNames.of(curr.code) ?? curr.name}
              </SelectItem>)}
            </SelectContent>
          </Select>
          <p className={note}>{t("dashboard.settings.currency.description")}</p>
        </section>
      </div>

      <section className="event-card space-y-2 p-4">
        <h2 className={titleClass}><Eye size={20} />{t("eventStudio.messages.visibility")}</h2>
        <p className={note}>{t("eventStudio.messages.visibilityHint")}</p>
        <div className="divide-y border-y">
          {publicOptions.map(id => {
            const active = draft.publicTabs.includes(id);
            return <SettingSwitch key={id} id={"event-public-" + id} label={t(`dashboard.tabs.${id}`)}
              disabled={busy || id === "overview"} checked={active} onCheckedChange={() => edit({ publicTabs: active
                ? draft.publicTabs.filter(tab => tab !== id) : [...draft.publicTabs, id] })} />;
          })}
        </div>
        <p className={note}>{t("eventStudio.messages.visibilityEdit")}</p>
      </section>
    </div>

    {participantsKnown
      ? <TeamInviteManager eventSlug={event.slug} eventId={event.id} participants={participants} onUpdate={onUpdate} />
      : <section className="event-card space-y-2 p-4">
          <h2 className={titleClass}>{t("dashboard.team.title")}</h2>
          <p role="alert">{t("eventStudio.unavailable")}</p>
          <Button variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={onUpdate}>{t("common.retry")}</Button>
        </section>}

    {(dirty || confirmed || failure === "readOnly") && <div className="sticky bottom-0 z-10 space-y-2 border-t bg-background pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      {confirmed && !dirty && <p role="status" className="flex min-h-12 items-center justify-center gap-2 text-sm font-semibold">
        <Check size={18} />{t("notifications.settingsSaved")}
      </p>}
      {(failure === "saveFailed" || failure === "readOnly") &&
        <p className="text-sm font-semibold" role="alert">{t(`eventStudio.messages.${failure}`)}</p>}
      {dirty && <EventAction data-testid="event-settings-save" className="w-full" disabled={busy}
        aria-busy={saving === "settings"} onClick={() => void submit()}>
        {saving === "settings" ? <Loader2 className="motion-safe:animate-spin" size={18} /> : <Save size={18} />}
        {t(saving === "settings" ? "common.saving" : "dashboard.form.saveChanges")}
      </EventAction>}
    </div>}
  </div>;
}
