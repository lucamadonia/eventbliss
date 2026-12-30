/**
 * usePartyResume — gibt es eine unterbrochene Set-Liste?
 *
 * Bewusst eine eigene Datei: Sichtbarkeit UND Ausblenden liegen hier, damit
 * der Einhaengeort mit demselben Wert zwischen Fortsetzen-Hinweis und seinem
 * Standard-Knopf umschaltet. Laege der Zustand in der Komponente, entstuende
 * beim Ausblenden ein Loch statt der Rueckkehr zum Standard-Knopf.
 */
import { useCallback, useState } from "react";

import { nextFittingIndex } from "./setlist";
import { usePartySession } from "@/hooks/usePartySession";

const DISMISS_KEY = "eventbliss_party_resume_dismissed";

function readDismissed(): string | null {
  try {
    return sessionStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

function writeDismissed(token: string): void {
  try {
    sessionStorage.setItem(DISMISS_KEY, token);
  } catch {
    // Speicher nicht verfuegbar — der Hinweis bleibt eben sichtbar.
  }
}

export interface PartyResumeState {
  /** true = den Fortsetzen-Hinweis statt des Standard-Knopfs zeigen. */
  visible: boolean;
  /** Das faellige Spiel; `null`, solange nichts fortzusetzen ist. */
  index: number;
  gameId: string | null;
  dismiss: () => void;
}

/**
 * Gibt es eine unterbrochene Set-Liste?
 *
 * An GENAU EINER Stelle aufrufen — dort, wo der Hinweis auch gerendert wird.
 * Der Ausblend-Zustand lebt in diesem Hook; zwei Aufrufer haetten zwei
 * getrennte Zustaende.
 */
export function usePartyResumeState(): PartyResumeState {
  const { session } = usePartySession();
  const [dismissedToken, setDismissedToken] = useState<string | null>(readDismissed);

  const index = session?.playMode !== 'controllers' && session?.playlistActive
    ? nextFittingIndex(session.playlist, session.playlistIndex, session.players.length)
    : -1;
  const token = session ? `${session.id}:${index}` : null;
  const gameId = session?.playlist[index] ?? null;

  const dismiss = useCallback(() => {
    if (!token) return;
    writeDismissed(token);
    setDismissedToken(token);
  }, [token]);

  return {
    visible: gameId !== null && token !== null && token !== dismissedToken,
    gameId,
    index,
    dismiss,
  };
}
