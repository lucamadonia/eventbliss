import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePremium } from "./usePremium";

export function usePartyPass(account?: string, pending = false) {
  const [, tick] = useState(0);
  const query = useQuery({
    queryKey: ["party-pass", account],
    enabled: !!account,
    retry: 1,
    staleTime: 15_000,
    refetchInterval: pending ? 4000 : 60_000,
    refetchOnWindowFocus: "always",
    queryFn: async () => {
      const start = Date.now();
      const elapsed = performance.now();
      const { data, error } = await supabase.rpc("my_party_pass");
      if (error || !data || typeof data !== "object" || Array.isArray(data) ||
        data.account !== account || typeof data.now !== "string") throw new Error("Pass unavailable");
      if (typeof data.expires !== "string") return null;
      const duration = Date.parse(data.expires) - Date.parse(data.now);
      if (!(duration > 0 && duration <= 86_400_000)) return null;
      return { expires: data.expires, end: start + duration, deadline: elapsed + duration };
    },
  });
  const pass = query.data;
  const remaining = pass ? Math.min(pass.end - Date.now(), pass.deadline - performance.now()) : 0;
  useEffect(() => {
    if (remaining <= 0) return;
    const wake = () => tick(n => n + 1);
    const timer = window.setTimeout(wake, Math.ceil(remaining));
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [remaining]);
  return { expires: remaining > 0 ? pass.expires : null, ready: query.isSuccess,
    loading: query.isLoading, refresh: query.refetch };
}

// Only game and party surfaces include a pass. AI, planning and account features
// keep reading the subscription state from usePremium.
export function usePartyAccess() {
  const premium = usePremium();
  const pass = usePartyPass(premium.userId);
  return { isPremium: premium.isPremium || !!pass.expires,
    loading: premium.loading || (!premium.isPremium && pass.loading) };
}
