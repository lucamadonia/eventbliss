/**
 * responseHelpers — types, constants, and pure helpers for the native responses tab.
 */
import type { TFunction } from "i18next";
import {
  CheckCircle, HelpCircle, XCircle, MapPin, DollarSign,
  CalendarDays, Car, Dumbbell, Wine,
} from "lucide-react";
import { tOption, type EventSettings } from "@/lib/survey-config";

// ─── Types ───────────────────────────────────────────────────────

export interface ResponseRow {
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
  de_city: string | null;
  created_at: string;
  updated_at: string;
  /** Extra answer data (multi-select choices + custom question answers).
   *  Null/undefined on legacy rows — always access defensively. */
  meta?: {
    budget_choices?: string[];
    destination_choices?: string[];
    duration_choices?: string[];
    custom_answers?: Record<string, string | boolean>;
  } | null;
}

export type AttendanceFilter = "alle" | "yes" | "maybe" | "no";

// Count submissions, never compare them to invitations or account memberships.
export function attendanceTotals(rows: { attendance: string }[]) {
  const counts = { yes: 0, maybe: 0, no: 0 };
  for (const { attendance } of rows) {
    if (attendance === "yes" || attendance === "maybe" || attendance === "no") counts[attendance]++;
  }
  return counts;
}

export function filterResponses<T extends Pick<ResponseRow, "attendance" | "participant"> & { de_city?: string | null }>(
  rows: T[], filter: AttendanceFilter, search: string, locale: string,
) {
  const query = search.trim().toLocaleLowerCase(locale);
  return rows.filter(row => (filter === "alle" || row.attendance === filter)
    && (!query || row.participant.toLocaleLowerCase(locale).includes(query)
      || row.de_city?.toLocaleLowerCase(locale).includes(query)));
}

export interface CategoryDef {
  key: keyof ResponseRow;
  i18nKey: string;
  icon: typeof MapPin;
}

// ─── Constants ───────────────────────────────────────────────────

export const ATTENDANCE_CONFIG = {
  yes: {
    icon: CheckCircle,
    i18nKey: "confirmed",
    text: "text-emerald-900 dark:text-emerald-200",
    bg: "bg-emerald-500/15",
    border: "border-emerald-500/30",
  },
  maybe: {
    icon: HelpCircle,
    i18nKey: "maybe",
    text: "text-amber-900 dark:text-amber-200",
    bg: "bg-amber-500/15",
    border: "border-amber-500/30",
  },
  no: {
    icon: XCircle,
    i18nKey: "declined",
    text: "text-red-900 dark:text-red-200",
    bg: "bg-red-500/15",
    border: "border-red-500/30",
  },
} as const;

export const CATEGORIES: CategoryDef[] = [
  { key: "attendance",    i18nKey: "attendance",    icon: CheckCircle },
  { key: "budget",        i18nKey: "budget",        icon: DollarSign },
  { key: "destination",   i18nKey: "destination",   icon: MapPin },
  { key: "duration_pref", i18nKey: "duration_pref", icon: CalendarDays },
  { key: "travel_pref",   i18nKey: "travel_pref",   icon: Car },
  { key: "fitness_level", i18nKey: "fitness_level", icon: Dumbbell },
  { key: "alcohol",       i18nKey: "alcohol",       icon: Wine },
];

// ─── Helpers ─────────────────────────────────────────────────────

export function timeAgo(dateStr: string, t: TFunction): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t("nativeResponses.timeAgo.justNow");
  if (mins < 60) return t("nativeResponses.timeAgo.minutesAgo", { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("nativeResponses.timeAgo.hoursAgo", { count: hrs });
  const days = Math.floor(hrs / 24);
  if (days === 1) return t("nativeResponses.timeAgo.yesterday");
  if (days < 7) return t("nativeResponses.timeAgo.daysAgo", { count: days });
  return new Date(dateStr).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Translate raw DB enum values (de_city, either, day, etc.) to localized labels.
 * Falls back to the raw value if no translation key exists.
 */
export function translateValue(val: string, field: string, t: TFunction): string {
  // Field-specific translation maps
  const keyMap: Record<string, Record<string, string>> = {
    destination: {
      de_city: "responseValues.destination.deCity",
      barcelona: "responseValues.destination.barcelona",
      lisbon: "responseValues.destination.lisbon",
      prague: "responseValues.destination.prague",
      budapest: "responseValues.destination.budapest",
      either: "responseValues.either",
    },
    duration_pref: {
      day: "responseValues.duration.day",
      weekend: "responseValues.duration.weekend",
      either: "responseValues.either",
    },
    travel_pref: {
      daytrip: "responseValues.travel.daytrip",
      one_night: "responseValues.travel.oneNight",
      two_nights: "responseValues.travel.twoNights",
      either: "responseValues.either",
    },
    fitness_level: {
      chill: "responseValues.fitness.chill",
      normal: "responseValues.fitness.normal",
      sporty: "responseValues.fitness.sporty",
    },
    alcohol: {
      yes: "responseValues.yes",
      no: "responseValues.no",
      either: "responseValues.either",
    },
    attendance: {
      yes: "nativeResponses.attendance.confirmed",
      maybe: "nativeResponses.attendance.maybe",
      no: "nativeResponses.attendance.declined",
    },
  };

  const fieldMap = keyMap[field];
  if (!fieldMap) return val;
  const key = fieldMap[val.toLowerCase()];
  if (!key) return val; // unknown value — show raw
  const translated = t(key);
  return translated === key ? val : translated; // fallback if key not found in locale
}

// ─── Option-label resolution ─────────────────────────────────────
//
// Answers store raw option VALUES (slugs). Built-in slugs translate via
// i18n (surveyOptions.<group>.<value>); AI-generated/custom options only
// carry their human label inside event.settings.<group>_options. The
// resolver chains: i18n → settings label → legacy map → raw value.

/** Response field → settings options array + tOption i18n group. */
const FIELD_OPTION_SOURCES: Record<
  string,
  { optionsKey: keyof EventSettings; group: string }
> = {
  budget: { optionsKey: "budget_options", group: "budget" },
  destination: { optionsKey: "destination_options", group: "destination" },
  duration_pref: { optionsKey: "duration_options", group: "duration" },
  travel_pref: { optionsKey: "travel_options", group: "travel" },
  fitness_level: { optionsKey: "fitness_options", group: "fitness" },
  alcohol: { optionsKey: "alcohol_options", group: "alcohol" },
  attendance: { optionsKey: "attendance_options", group: "attendance" },
  preferences: { optionsKey: "activity_options", group: "activity" },
};

export type OptionLabelResolver = (field: string, value: string) => string;

/**
 * Build a resolver bound to this event's (merged) settings. Pass the result
 * of `mergeWithDefaults(event.settings)` so AI-generated option labels are
 * available; a null settings object degrades to i18n + legacy resolution.
 */
export function makeOptionLabelResolver(
  settings: EventSettings | null | undefined,
  t: TFunction,
): OptionLabelResolver {
  return (field, value) => {
    if (!value) return value;
    const src = FIELD_OPTION_SOURCES[field];
    if (src) {
      const options = settings?.[src.optionsKey] as
        | Array<{ value: string; label: string }>
        | undefined;
      const stored = options?.find((o) => o.value === value)?.label;
      // tOption: i18n wins for built-in slugs; otherwise the stored label.
      const resolved = tOption(
        (key: string, defaultValue?: string) => t(key, defaultValue ?? key),
        src.group,
        value,
        stored ?? value,
      );
      if (resolved && resolved !== value) return resolved;
    }
    // Legacy hardcoded map (old built-in response slugs like de_city/daytrip)
    const legacy = translateValue(value, field, t);
    return legacy !== value ? legacy : value;
  };
}

export function getInitials(name: string): string {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

export function countValues(arr: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  arr.forEach((v) => {
    const key = v.trim();
    if (key) counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}
