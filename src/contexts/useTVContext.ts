import { createContext, useContext } from "react";
import { type TVBroadcastAPI } from "@/hooks/useTVBroadcast";

export interface TVBroadcastContextAPI extends TVBroadcastAPI {
  /** A TV recently acknowledged the broadcast. An open channel alone is insufficient. */
  hasViewer: boolean;
  /** Show connection instructions even on routes without the floating button. */
  openConnection: () => void;
}

const TVCtx = createContext<TVBroadcastContextAPI | null>(null);

/**
 * Access the TV broadcast function from inside a game.
 * Returns null if not wrapped in TVBroadcastProvider.
 */
export function useTVContext(): TVBroadcastContextAPI | null {
  return useContext(TVCtx);
}

export { TVCtx };
