import { useQuery } from "@tanstack/react-query";
import { useAuthContext } from "@/components/auth/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { activityCategory, hhmm } from "@/lib/schedule-utils";
import type { ScheduleActivity } from "@/pages/native/NativeScheduleActivityForm";

export const nativeScheduleKey = (eventSlug: string) => ["native-schedule", eventSlug] as const;

export function useNativeSchedule(eventSlug: string, enabled = true) {
  const { user } = useAuthContext();
  return useQuery({
    queryKey: [...nativeScheduleKey(eventSlug), user?.id ?? "anon"],
    enabled: enabled && !!eventSlug,
    staleTime: 30_000,
    queryFn: async () => {
      const { data: eventData, error: eventError } = await supabase
        .from("events")
        .select("id, event_date")
        .eq("slug", eventSlug)
        .maybeSingle();
      // A failed request is an error, not an empty schedule.
      if (eventError) throw eventError;
      if (!eventData) return { eventId: null as string | null, eventDate: null as string | null, activities: [] as ScheduleActivity[] };

      const { data, error } = await supabase
        .from("schedule_activities")
        .select("*")
        .eq("event_id", eventData.id)
        .order("day_date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;

      const activities: ScheduleActivity[] = (data || []).map((a) => ({
        id: a.id,
        dayDate: a.day_date,
        startTime: hhmm(a.start_time),
        endTime: hhmm(a.end_time),
        title: a.title,
        category: activityCategory(a.category),
        description: a.description || "",
        notes: a.notes || "",
        location: a.location || "",
        estimatedCost: a.estimated_cost != null ? Number(a.estimated_cost) : null,
        costPerPerson: a.cost_per_person ?? true,
        currency: a.currency || "EUR",
        responsibleId: a.responsible_participant_id ?? null,
      }));

      return { eventId: eventData.id as string | null, eventDate: (eventData.event_date as string | null)?.slice(0, 10) ?? null, activities };
    },
  });
}
