import { useMemo } from "react";
import { useLocation, matchPath } from "react-router-dom";
import { Sparkles, CalendarHeart, Gamepad2, Lightbulb, User } from "lucide-react";

export interface Tab {
  to: string;
  labelKey: string;
  icon: typeof Sparkles;
  matchPrefix?: string;
}

export const TABS: Tab[] = [
  { to: "/", labelKey: "nativeTabs.home", icon: Sparkles },
  { to: "/my-events", labelKey: "nativeTabs.events", icon: CalendarHeart, matchPrefix: "/my-events" },
  { to: "/games", labelKey: "nativeTabs.play", icon: Gamepad2, matchPrefix: "/games" },
  { to: "/ideas", labelKey: "nativeTabs.ideas", icon: Lightbulb, matchPrefix: "/ideas" },
  { to: "/profile", labelKey: "nativeTabs.profile", icon: User, matchPrefix: "/profile" },
];

// Routes where the tab bar should be hidden (deep screens, modals, games).
const HIDDEN_PATTERNS = [
  "/tour",
  "/auth",
  "/create",
  "/join",
  "/scan-qr",
  "/danke",
  "/premium",
  "/tv",
  "/tv/:roomCode",
  "/e/:slug",
  "/e/:slug/dashboard",
  "/e/:slug/expenses",
  "/e/:slug/claim/:token",
  "/client/:token",
  "/games/:gameId",
  "/admin/*",
  "/legal/*",
  "/partner-portal",
  "/partner-apply",
  "/agency",
  "/agency-portal",
  "/agency-apply",
  "/marketplace/service/:slug",
  "/marketplace/agency/:slug",
];

export function useTabBarVisible(): boolean {
  const location = useLocation();
  return useMemo(() => {
    // /games (exact) → show tab bar. /games/:gameId → hide.
    if (location.pathname === "/games") return true;
    return !HIDDEN_PATTERNS.some((pattern) =>
      matchPath({ path: pattern, end: true }, location.pathname) ||
      (pattern.endsWith("/*") && location.pathname.startsWith(pattern.slice(0, -2)))
    );
  }, [location.pathname]);
}
