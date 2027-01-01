/**
 * FloatingActionButton — themed FAB above the tab bar.
 * Opens a bottom sheet with quick actions: create event, join, quick game.
 */
import { NativeOverlayPortal } from "./NativeOverlayPortal";
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Calendar,
  Users,
  Gamepad2,
  Wifi,
  LogIn,
  QrCode,
} from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";
import { spring } from "@/lib/motion";
import { useTabBarVisible } from "./bottom-tabs";
import GameRoomSheet from "./GameRoomSheet";

interface Action {
  icon: typeof Calendar;
  label: string;
  path?: string;
  onClick?: () => void;
}

export function FloatingActionButton({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [roomSheet, setRoomSheet] = useState<"create" | "join" | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const haptics = useHaptics();
  const visible = useTabBarVisible();

  // Party screens already provide their own primary actions. The global plus
  // otherwise sits over the leave/start controls just above the tab bar.
  const isPartyScreen =
    location.pathname === "/party" || location.pathname.startsWith("/party/");
  // Home has its own trigger in the header, so no floating control obscures
  // a card on short phones. The menu and room actions are the same everywhere.
  if (!visible || isPartyScreen || inline !== (location.pathname === "/"))
    return null;

  const handleToggle = () => {
    haptics.medium();
    setOpen((o) => !o);
  };

  const go = (path: string) => {
    haptics.light();
    setOpen(false);
    setTimeout(() => navigate(path), 120);
  };

  const openRoom = (tab: "create" | "join") => {
    haptics.light();
    setOpen(false);
    setTimeout(() => setRoomSheet(tab), 120);
  };

  // Context-aware actions based on current tab
  const isGamesTab = location.pathname === "/games";

  const actions: Action[] = [
    {
      icon: QrCode,
      label: t("nativeFab.scanQr", "QR-Code scannen"),
      path: "/scan-qr",
    },
    {
      icon: Calendar,
      label: t("nativeFab.createEvent"),
      path: "/create",
    },
    {
      icon: Users,
      label: t("nativeFab.joinEvent"),
      path: "/join",
    },
    {
      icon: Wifi,
      label: t("nativeFab.createRoom"),
      onClick: () => openRoom("create"),
    },
    {
      icon: LogIn,
      label: t("nativeFab.joinRoom"),
      path: "/join-room",
    },
    ...(isGamesTab
      ? []
      : [
          {
            icon: Gamepad2,
            label: t("nativeFab.quickGame"),
            path: "/games",
          } as Action,
        ]),
  ];

  return (
    <>
      {inline && (
        <button
          type="button"
          className="home-quick"
          data-testid="home-quick"
          onClick={handleToggle}
          aria-expanded={open}
          aria-label={t("common.actions")}
        >
          <Plus size={22} aria-hidden />
        </button>
      )}
      <NativeOverlayPortal>
        {/* Backdrop when open */}
        <AnimatePresence>
          {open && (
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={handleToggle}
            />
          )}
        </AnimatePresence>

        {/* FAB + action stack */}
        {/* 10px Luft ueber der Tab-Leiste - Hoehe kommt aus --tabbar-space. */}
        <div
          className="fixed z-50 end-5 flex flex-col items-end pointer-events-none"
          style={{ bottom: "calc(var(--tabbar-space) + 10px)" }}
        >
          <AnimatePresence>
            {open && (
              <motion.div
                className="flex flex-col items-end gap-3 mb-4 pointer-events-auto"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {actions.map((a, i) => {
                  const Icon = a.icon;
                  return (
                    <motion.button
                      data-testid={
                        a.path === "/scan-qr" ? "quick-scan" : undefined
                      }
                      key={a.label}
                      onClick={() =>
                        a.onClick ? a.onClick() : a.path && go(a.path)
                      }
                      className="flex items-center gap-3"
                      initial={{ x: 40, opacity: 0, scale: 0.8 }}
                      animate={{ x: 0, opacity: 1, scale: 1 }}
                      exit={{ x: 40, opacity: 0, scale: 0.8 }}
                      transition={{ ...spring.bouncy, delay: i * 0.05 }}
                    >
                      <span className="px-3 py-1.5 rounded-full bg-card border border-border text-sm text-card-foreground font-medium whitespace-nowrap shadow-lg">
                        {a.label}
                      </span>
                      <div className="w-12 h-12 rounded-full bg-card text-primary flex items-center justify-center shadow-lg">
                        <Icon className="w-5 h-5" />
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {(!inline || open) && (
            <motion.button
              data-testid="quick-toggle"
              aria-label={t(open ? "common.close" : "common.actions")}
              aria-expanded={open}
              onClick={handleToggle}
              className="pointer-events-auto w-14 h-14 rounded-full gradient-primary text-primary-foreground shadow-md flex items-center justify-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              whileTap={{ scale: 0.92 }}
              animate={{ rotate: open ? 45 : 0 }}
              transition={spring.snappy}
            >
              <Plus className="w-6 h-6" />
            </motion.button>
          )}
        </div>

        {/* Game Room bottom sheet */}
        <GameRoomSheet
          open={roomSheet !== null}
          onOpenChange={(o) => !o && setRoomSheet(null)}
          initialTab={roomSheet || "create"}
        />
      </NativeOverlayPortal>
    </>
  );
}
