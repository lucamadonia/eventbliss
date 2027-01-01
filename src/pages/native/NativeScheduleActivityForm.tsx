/**
 * NativeScheduleActivityForm — bottom sheet to add, edit or delete one
 * schedule activity. Pure form: the schedule tab does the saving.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EventAction } from "@/components/dashboard/EventSurface";
import { ScheduleIcon } from "@/components/dashboard/ScheduleIcon";
import { Loader2, Trash2 } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { useBackGuard } from "@/lib/back-guard";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ACTIVITY_CATEGORIES, isFarFromEvent, parseCost, type ActivityCategory } from "@/lib/schedule-utils";

/** One row of `schedule_activities`, as the schedule tab shows it. */
export interface ScheduleActivity {
  id: string;
  dayDate: string;
  startTime: string | null;
  endTime: string | null;
  title: string;
  category: ActivityCategory;
  /** Free text written on the web ("description"); read-only here. */
  description: string;
  notes: string;
  location: string;
  estimatedCost: number | null;
  costPerPerson: boolean;
  currency: string;
  responsibleId: string | null;
}

/** What the form hands back: already validated, cost parsed. */
export interface ActivityDraft {
  title: string;
  dayDate: string;
  startTime: string;
  endTime: string;
  category: ActivityCategory;
  notes: string;
  location: string;
  estimatedCost: number | null;
  costPerPerson: boolean;
  responsibleId: string | null;
}

interface Props {
  open: boolean;
  /** The activity being edited; null adds a new one. */
  activity: ScheduleActivity | null;
  /** Day a new activity starts on (the day the user is looking at). */
  defaultDate: string;
  /** The event's own day, to catch a date picked in the wrong month. */
  eventDate: string | null;
  people: { id: string; name: string }[];
  currency: string;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: ActivityDraft) => void;
  onDelete: () => void;
}

const label = "mb-2 block text-sm font-semibold";
const field = "event-field block bg-card";

export default function NativeScheduleActivityForm({ open, activity, defaultDate, eventDate, people, currency, busy, onClose, onSave, onDelete }: Props) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const [title, setTitle] = useState("");
  const [dayDate, setDayDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("13:00");
  const [category, setCategory] = useState<ActivityCategory>("activity");
  const [location, setLocation] = useState("");
  const [cost, setCost] = useState("");
  const [costPerPerson, setCostPerPerson] = useState(true);
  const [responsibleId, setResponsibleId] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Every opening starts from the activity (or a blank one) — never from the last draft.
  useEffect(() => {
    if (!open) return;
    setTitle(activity?.title ?? "");
    setDayDate(activity?.dayDate ?? defaultDate);
    setStartTime(activity ? activity.startTime ?? "" : "12:00");
    setEndTime(activity ? activity.endTime ?? "" : "13:00");
    setCategory(activity?.category ?? "activity");
    setLocation(activity?.location ?? "");
    setCost(activity?.estimatedCost != null ? String(activity.estimatedCost) : "");
    setCostPerPerson(activity?.costPerPerson ?? true);
    setResponsibleId(activity?.responsibleId ?? "");
    setNotes(activity?.notes ?? "");
    setConfirmDelete(false);
  }, [open, activity, defaultDate]);

  const timesInvalid = !!startTime && !!endTime && endTime <= startTime;
  const parsedCost = parseCost(cost);
  const valid = !!title.trim() && !!dayDate && !timesInvalid && parsedCost !== "invalid";
  const close = () => { if (!busy) onClose(); };

  const invoker = useRef<HTMLElement | null>(null);
  useBackGuard(() => { close(); return true; }, open);

  const submit = () => {
    if (!valid || busy) return;
    onSave({
      title: title.trim(), dayDate, startTime, endTime, category,
      notes: notes.trim(), location: location.trim(),
      estimatedCost: parsedCost, costPerPerson,
      responsibleId: responsibleId || null,
    });
  };

  return (
    <Sheet open={open} onOpenChange={next => { if (!next) close(); }}>
      <SheetContent side="bottom" aria-describedby={undefined}
        onOpenAutoFocus={() => { invoker.current = document.activeElement as HTMLElement; }}
        onCloseAutoFocus={(event) => {
          if (invoker.current?.isConnected) {
            event.preventDefault();
            invoker.current.focus({ preventScroll: true });
          }
        }}
        className="event-sheet native-scroll mx-auto max-w-xl rounded-t-[28px] bg-background px-5 [overflow-wrap:anywhere]">
        <SheetTitle className="mb-4 pe-12 text-start text-xl">
          {t(activity ? "nativeSchedule.editActivity" : "eventStudio.responses.addActivity")}
        </SheetTitle>
        <div className="space-y-4">
          <div>
            <label htmlFor="native-activity-title" className={label}>{t("nativeSchedule.form.title")}</label>
            <input
              id="native-activity-title"
              type="text"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("nativeSchedule.form.titlePlaceholder")}
              className={field}
            />
          </div>

          {/* The day is a real choice: a weekend has more than the event date. */}
          <div>
            <label htmlFor="native-activity-date" className={label}>{t("planner.form.date")}</label>
            <input
              id="native-activity-date"
              type="date"
              value={dayDate}
              onChange={(e) => setDayDate(e.target.value)}
              className={cn(field, "appearance-none")}
            />
            {/* A hint, not a block: some plans really do start weeks earlier. */}
            {isFarFromEvent(dayDate, eventDate) && (
              <p role="status" className="mt-1.5 text-xs text-amber-500">{t("nativeSchedule.farFromEvent")}</p>
            )}
          </div>

          {/* Keep the two times together as one compact range on phones. */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
            <div className="min-w-0">
              <label htmlFor="native-activity-start" className={label}>{t("planner.form.startTime")}</label>
              <input
                id="native-activity-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  const start = e.target.value;
                  setStartTime(start);
                  if (start && endTime && endTime <= start) {
                    const [hour, minute] = start.split(":").map(Number);
                    setEndTime(`${String(Math.min(hour + 1, 23)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
                  }
                }}
                className="native-activity-time event-field block appearance-none !px-1 text-center"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="native-activity-end" className={label}>{t("planner.form.endTime")}</label>
              <input
                id="native-activity-end"
                type="time"
                min={startTime || undefined}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="native-activity-time event-field block appearance-none !px-1 text-center"
              />
            </div>
            {timesInvalid && (
              <p role="alert" className="col-span-full text-xs text-destructive">{t("nativeSchedule.form.endAfterStart")}</p>
            )}
          </div>

          <div>
            <span className={label}>{t("nativeSchedule.form.category")}</span>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
              {ACTIVITY_CATEGORIES.map((value) => {
                const active = category === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => { haptics.light(); setCategory(value); }}
                    className="event-filter !rounded-2xl !px-2"
                    aria-pressed={active}
                  >
                    <ScheduleIcon category={value} />
                    <span className="min-w-0 break-words leading-tight">{t(`nativeSchedule.categories.${value}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="native-activity-location" className={label}>{t("nativeSchedule.form.location")}</label>
            <input
              id="native-activity-location"
              type="text"
              value={location}
              maxLength={200}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t("planner.form.locationPlaceholder")}
              className={field}
            />
          </div>

          <div>
            <label htmlFor="native-activity-cost" className={label}>{t("nativeSchedule.form.cost")} ({currency})</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="native-activity-cost"
                type="text"
                inputMode="decimal"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0"
                aria-invalid={parsedCost === "invalid"}
                className={cn(field, "min-w-0 flex-[1_1_6rem] tabular-nums", parsedCost === "invalid" && "border-destructive/60")}
              />
              <button
                type="button"
                role="switch"
                aria-checked={costPerPerson}
                onClick={() => { haptics.light(); setCostPerPerson((value) => !value); }}
                className={cn(
                  "min-h-12 rounded-2xl border px-4 text-sm font-medium transition-colors",
                  costPerPerson ? "border-violet-400/60 bg-violet-500/15 text-foreground" : "border-border/50 bg-muted/20 text-muted-foreground",
                )}
              >
                {t("planner.form.perPerson")}
              </button>
            </div>
          </div>

          {people.length > 0 && (
            <div>
              <label htmlFor="native-activity-responsible" className={label}>{t("nativeSchedule.form.responsible")}</label>
              <select
                id="native-activity-responsible"
                value={responsibleId}
                onChange={(e) => setResponsibleId(e.target.value)}
                className={cn(field, "appearance-none")}
              >
                <option value="">{t("nativeSchedule.noResponsible")}</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="native-activity-notes" className={label}>{t("nativeSchedule.form.notes")}</label>
            <textarea
              id="native-activity-notes"
              value={notes}
              maxLength={2000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("planner.form.notesPlaceholder")}
              rows={3}
              className="event-field py-3"
            />
          </div>

          <EventAction className="w-full" onClick={submit} disabled={!valid || busy} aria-busy={busy}>
            {busy && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />}
            {t(activity ? "common.save" : "nativeSchedule.form.add")}
          </EventAction>

          {/* Deleting takes a second tap on the same spot: no dialog, no accident. */}
          {activity && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!confirmDelete) { haptics.light(); setConfirmDelete(true); return; }
                haptics.warning();
                onDelete();
              }}
              className={cn(
                "flex w-full items-center justify-center gap-2 min-h-12 rounded-2xl text-sm font-semibold transition-colors disabled:opacity-50",
                confirmDelete ? "bg-destructive text-destructive-foreground" : "text-destructive active:bg-destructive/10",
              )}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {t(confirmDelete ? "nativeSchedule.deleteConfirm" : "common.delete")}
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
