import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Users,
  PartyPopper,
  ChevronRight,
  Store,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { useAuthContext } from "@/components/auth/AuthProvider";
import { useMyEvents } from "@/hooks/useMyEvents";
import { useHaptics } from "@/hooks/useHaptics";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { GuestHomeView } from "@/components/native/guest/GuestHomeView";
import { SmartHome } from "@/components/native/SmartHome";
import { upcomingEvents } from "@/components/native/smart-home";

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const { marketplaceOff } = useAppSwitches();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { events, isLoading, isError, refetch } = useMyEvents();
  const haptics = useHaptics();
  const { containerRef, PullIndicator } = usePullToRefresh({
    onRefresh: refetch,
  });
  const go = (path: string) => {
    haptics.light();
    navigate(path);
  };
  if (!user) return <GuestHomeView />;
  const sorted = upcomingEvents(events, new Date()).map((item) => item.event);
  const upcoming = [...new Set([...sorted, ...events])].slice(0, 5);
  return (
    <div
      ref={containerRef}
      className="relative h-full overflow-y-auto native-scroll safe-top pb-tabbar"
    >
      <PullIndicator />
      <SmartHome name={user.user_metadata?.first_name} events={events} />
      {isError && (
        <button
          className="mx-5 min-h-12"
          type="button"
          onClick={() => void refetch()}
        >
          {t("smartHost.eventsRetry")}
        </button>
      )}
      {(upcoming.length > 0 || isLoading) && (
        <motion.div
          className="mb-6"
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center justify-between px-5 mb-3">
            <h2 className="text-lg font-display font-semibold text-foreground flex items-center gap-2">
              <PartyPopper className="w-5 h-5 text-primary" />
              {t("native.home.yourEvents")}
            </h2>
            {upcoming.length > 0 && (
              <button
                onClick={() => go("/my-events")}
                className="text-xs text-muted-foreground font-medium flex items-center gap-0.5"
              >
                {t("native.home.allEvents")}
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex gap-3 overflow-x-auto px-5 pb-2 no-scrollbar">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex-shrink-0 w-64 h-[140px] rounded-2xl native-skeleton"
                />
              ))}
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto px-5 pb-2 no-scrollbar">
              {upcoming.map((event) => (
                <motion.button
                  key={event.id}
                  initial={false}
                  onClick={() => go(`/e/${event.slug}/dashboard`)}
                  whileTap={{ scale: 0.97 }}
                  className="flex-shrink-0 w-64 rounded-2xl p-4 bg-gradient-to-br from-foreground/[0.08] to-foreground/5 backdrop-blur border border-border text-left"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/20 flex items-center justify-center">
                      <PartyPopper className="w-5 h-5 text-violet-200" />
                    </div>
                    {event.event_date && (
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                        {new Date(
                          event.event_date.slice(0, 10) + "T12:00"
                        ).toLocaleDateString(i18n.language, {
                          day: "2-digit",
                          month: "short",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-semibold text-foreground truncate">
                    {event.name}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {event.honoree_name || event.event_type}
                  </p>
                  <div className="flex items-center gap-1 mt-3 text-xs text-muted-foreground">
                    <Users className="w-3 h-3" />
                    {event.participant_count} {t("native.home.participants")}
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </motion.div>
      )}
      {/* Marketplace shortcut — gone while an admin has switched the marketplace off */}
      {!marketplaceOff && (
        <motion.div
          className="px-5 mb-6"
          initial={false}
          animate={{ opacity: 1, y: 0 }}
        >
          <motion.button
            onClick={() => go("/marketplace")}
            whileTap={{ scale: 0.98 }}
            className="w-full relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/15 to-pink-600/10 border border-border text-left"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                <Store className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <p className="text-xs uppercase tracking-wider text-violet-300/80 font-semibold">
                  {t("native.home.marketplace", "Marketplace")}
                </p>
                <p className="text-lg font-display font-bold text-foreground">
                  {t("native.home.marketplaceSub", "Services & Erlebnisse")}
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground" />
            </div>
          </motion.button>
        </motion.div>
      )}
    </div>
  );
}
