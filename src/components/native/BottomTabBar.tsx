import { TABS, useTabBarVisible } from "./bottom-tabs";
export type { Tab } from "./bottom-tabs";
/**
 * BottomTabBar — iOS/Android-style bottom navigation with 5 tabs.
 * Glassmorphic bg, haptic feedback, hidden on specific routes (games, modals).
 */
import { useMemo } from "react";
import { useLocation, matchPath } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, CalendarHeart, Gamepad2, Lightbulb, User } from "lucide-react";
import { spring } from "@/lib/motion";
import { TabItem } from "./TabItem";

export function BottomTabBar() {
  const location = useLocation();
  const visible = useTabBarVisible();

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none"
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={spring.soft}
        >
          {/*
            ACHTUNG: Diese Geometrie ist die Quelle fuer spacing.tabbar in
            tailwind.config.ts (64px Pille + 12px mb-3 + Safe-Area = pb-tabbar).
            Wer h-[64px] oder mb-3 aendert, muss das Token mitziehen - sonst
            liegen app-weit Knoepfe wieder halb unter der Leiste.
          */}
          <div className="pointer-events-auto mx-auto mb-3 pb-[var(--tabbar-inset)] w-[calc(100%-24px)] max-w-[800px]">
            <div className="relative flex items-center justify-around h-[64px] rounded-[26px] bg-background/95 backdrop-blur-2xl border border-border shadow-[0_6px_32px_rgba(41,25,81,0.14)] dark:shadow-[0_6px_32px_rgba(0,0,0,0.36)] px-2">
              {TABS.map((tab) => {
                const isActive =
                  tab.to === "/"
                    ? location.pathname === "/"
                    : location.pathname.startsWith(tab.matchPrefix ?? tab.to);
                return <TabItem key={tab.to} tab={tab} active={isActive} />;
              })}
            </div>
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
