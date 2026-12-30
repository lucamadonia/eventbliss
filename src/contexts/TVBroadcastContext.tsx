/**
 * TVBroadcastContext — wraps ALL games to provide persistent TV broadcast.
 * Renders the TVConnectButton overlay and provides broadcastTV() via context.
 *
 * Place this ONCE above the game router so it persists across game switches.
 */
import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { useTVBroadcast, type TVBroadcastAPI } from "@/hooks/useTVBroadcast";
import { TV_STALE_MS, tvLinked } from "@/games/multiplayer/tv-link";
import { TVConnectButton } from "@/games/ui/TVConnectButton";

export interface TVBroadcastContextAPI extends TVBroadcastAPI {
  /** A TV recently acknowledged the broadcast. An open channel alone is insufficient. */
  hasViewer: boolean;
  /** Show connection instructions even on routes without the floating button. */
  openConnection: () => void;
}
const TVCtx = createContext<TVBroadcastContextAPI | null>(null);

interface Props {
  children: ReactNode;
  /** false = keine schwebende Pille auf diesem Bildschirm. */
  showConnectButton?: boolean;
  /** Optional session code from PartySession. Overrides auto-generated code. */
  sessionCode?: string;
}

export function TVBroadcastProvider({ children, sessionCode, showConnectButton = true }: Props) {
  const outer = useContext(TVCtx);
  // Liegt schon ein Provider darueber, NICHT verschachteln: `supabase.channel()`
  // dedupliziert nach Topic und gibt dieselbe Instanz zurueck. Zwei Provider mit
  // demselben TV-Code teilen sich also EINEN Kanal — und der zuerst abgebaute
  // ruft `removeChannel` darauf und reisst den anderen mit. Beim Routenwechsel
  // ueberlappen beide waehrend der Seiten-Animation; der Fernseher faellt dann
  // still tot um. Deshalb: durchreichen statt aufmachen.
  if (outer) return <>{children}</>;
  return (
    <TVBroadcastRoot sessionCode={sessionCode} showConnectButton={showConnectButton}>
      {children}
    </TVBroadcastRoot>
  );
}

function TVBroadcastRoot({ children, sessionCode, showConnectButton }: Props) {
  const tv = useTVBroadcast(sessionCode);
  const { activate, lastTvReadyAt } = tv;
  const [, refreshPresence] = useState(0);
  useEffect(() => {
    if (!lastTvReadyAt) return;
    const remaining = lastTvReadyAt + TV_STALE_MS + 1 - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => refreshPresence(n => n + 1), remaining);
    return () => window.clearTimeout(timer);
  }, [lastTvReadyAt]);
  const hasViewer = tv.isActive && tvLinked(lastTvReadyAt, Date.now(), TV_STALE_MS);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const openConnection = useCallback(() => {
    activate();
    setConnectionOpen(true);
  }, [activate]);

  return (
    <TVCtx.Provider value={{ ...tv, hasViewer, openConnection }}>
      {children}
      {/* Die schwebende Pille gehoert nicht auf jeden Bildschirm. Seit der
          Provider ueber der gesamten App haengt, entscheidet der Aufrufer. */}
      <TVConnectButton tvCode={tv.displayCode} isActive={tv.isActive} connected={hasViewer} showPartyRemote={!!sessionCode} onActivate={tv.activate}
        showTrigger={showConnectButton} expanded={connectionOpen} onExpandedChange={setConnectionOpen} />
    </TVCtx.Provider>
  );
}

/**
 * Access the TV broadcast function from inside a game.
 * Returns null if not wrapped in TVBroadcastProvider.
 */
export function useTVContext(): TVBroadcastContextAPI | null {
  return useContext(TVCtx);
}
