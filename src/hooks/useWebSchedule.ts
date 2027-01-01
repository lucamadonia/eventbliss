import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthContext } from "@/components/auth/auth-context";
import { edgeHeaders } from "@/lib/edge";
import type { ActivityCategory } from "@/lib/category-config";

export interface Activity {
  id: string;
  event_id: string;
  title: string;
  description: string | null;
  day_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  location_url: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  estimated_cost: number | null;
  currency: string;
  cost_per_person: boolean;
  requirements: string[] | null;
  notes: string | null;
  responsible_participant_id: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  category: ActivityCategory;
}

export interface PlannerComment {
  id: string;
  activity_id: string;
  participant_id: string;
  content: string;
  created_at: string;
  participant_name?: string;
}

interface PlannerData {
  activities: Activity[];
  comments: PlannerComment[];
}

/** One web planner result per event and viewer. The overview reads only
 * today's public-facing fields and never requests the native data source. */
export function useWebSchedule(eventId: string, canManage: boolean, enabled = true) {
  const { user } = useAuthContext();
  const client = useQueryClient();
  const queryKey = ["event-planner", eventId, user?.id ?? "anon", canManage] as const;
  const query = useQuery({
    queryKey,
    enabled: enabled && !!eventId,
    retry: false,
    staleTime: 30_000,
    queryFn: async ({ signal }): Promise<PlannerData> => {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-planner-data?event_id=${eventId}`,
        { headers: await edgeHeaders(), signal },
      );
      if (!response.ok) throw new Error("Failed to fetch planner data");
      const result = await response.json();
      if (!Array.isArray(result.activities)) throw new Error("Missing activities");
      return { activities: result.activities, comments: Array.isArray(result.comments) ? result.comments : [] };
    },
  });
  const updateActivity = (id: string, fields: Partial<Activity>) => {
    client.setQueryData<PlannerData>(queryKey, data => data && ({
      ...data,
      activities: data.activities.map(item => item.id === id ? { ...item, ...fields } : item),
    }));
  };
  return { query, updateActivity };
}
