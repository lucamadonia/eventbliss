import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Store } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppSwitches } from "@/hooks/useAppSwitches";
import { useAuthContext } from "@/components/auth/auth-context";
import { useMyEvents } from "@/hooks/useMyEvents";
import { useHaptics } from "@/hooks/useHaptics";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { GuestHomeView } from "@/components/native/guest/GuestHomeView";
import { SmartHome } from "@/components/native/SmartHome";
import { HomeEventTickets } from "@/components/native/HomeEventTickets";

export default function HomeScreen() {
  const { t } = useTranslation();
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
  return (
    <div
      ref={containerRef}
      className="home-page relative native-scroll safe-top"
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
      <HomeEventTickets events={events} loading={isLoading} onOpen={go} />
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
