import { lazy } from "react";

// Loader factories are exported so NativeApp can warm the chunks during the
// splash animation (same modules — lazy() below reuses the cached import).
const loadHomeScreen = () => import("@/pages/native/HomeScreen");

const loadEventsScreen = () => import("@/pages/native/EventsScreen");

const loadGamesScreen = () => import("@/pages/native/GamesScreen");

const loadIdeasScreen = () => import("@/pages/native/IdeasScreen");

const loadProfileScreen = () => import("@/pages/native/ProfileScreen");

export const TAB_SCREEN_LOADERS = [
  loadHomeScreen,
  loadEventsScreen,
  loadGamesScreen,
  loadIdeasScreen,
  loadProfileScreen,
];

export { loadHomeScreen, loadEventsScreen, loadGamesScreen, loadIdeasScreen, loadProfileScreen };
