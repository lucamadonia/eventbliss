/**
 * PartyNightFlow — schaltet den Uebergang zwischen zwei Playlist-Spielen.
 *
 * Warum diese Komponente im AEUSSEREN `GamesHub`-Rahmen haengt und nicht neben
 * dem laufenden Spiel: Alle Spiele verlassen sich am Ende mit einem schlichten
 * `navigate('/games')`. Damit verschwindet der ganze `/games/:gameId`-Teilbaum
 * genau in dem Augenblick, in dem der Uebergang erscheinen muesste. Der
 * aeussere Rahmen ueberlebt diesen Wechsel.
 *
 * Erkennung: `usePartySession` ist ein Modul-Store, also sieht diese
 * Komponente den Eintrag aus `reportGameResult` sofort — ohne dass irgendjemand
 * Zustand durchreichen muss.
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { usePartySession } from "@/hooks/usePartySession";

import { PartyInterstitial } from "./PartyInterstitial";
import { useTVContext } from "@/contexts/TVBroadcastContext";
import { resetTvView, setTvView, getRulesIntro } from "@/games/tv/tv-view";
import { buildPartyNightState } from "@/games/party/standings";
import { nextFittingIndex } from "./setlist";
import { partyGameName } from "@/hooks/useTVGameBridge";
import { useTranslation } from "react-i18next";

/**
 * Was bereits gezeigt wurde — in `localStorage`, nicht in `sessionStorage`.
 *
 * Nach einem App-Kill soll NICHT der Uebergang aufpoppen, sondern der
 * Fortsetzen-Hinweis im Spiele-Tab. Ein Marker, der den Neustart ueberlebt,
 * haelt diese beiden Wege sauber getrennt.
 */
const SEEN_KEY = "eventbliss_party_interstitial_seen";

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function writeSeen(token: string): void {
  try {
    localStorage.setItem(SEEN_KEY, token);
  } catch {
    // Speicher nicht verfuegbar — dann erscheint der Uebergang eben erneut.
  }
}

export function PartyNightFlow() {
  const navigate = useNavigate();
  const party = usePartySession();
  const tv = useTVContext();
  const { i18n } = useTranslation();
  const session = party.session;
  const [seenToken, setSeenToken] = useState<string | null>(readSeen);

  /**
   * Der Uebergang gehoert genau dann auf den Schirm, wenn das zuletzt
   * beendete Spiel DAS Spiel der laufenden Playlist war.
   *
   * Die Pruefung auf die Kennung ist der Unterschied zwischen "Spiel 4 von 8
   * ist durch" und einer Zwischenrunde, die jemand nebenbei ad hoc gestartet
   * hat — letztere darf die Playlist nicht weiterschieben.
   */
  const lastEntry =
    session && session.gameHistory.length > 0
      ? session.gameHistory[session.gameHistory.length - 1]
      : null;
  const currentPlaylistGame = session?.playlist[session.playlistIndex] ?? null;
  const finishedPlaylistGame =
    !!session &&
    session.playlistActive &&
    session.currentGameId === null &&
    session.playlistMatchIndex === session.playlistIndex &&
    !!lastEntry &&
    !!currentPlaylistGame &&
    lastEntry.gameId === currentPlaylistGame;

  /** Kennzeichnet genau diesen Spielausgang; die Laenge der Historie zaehlt mit. */
  const token =
    session && finishedPlaylistGame
      ? `${session.id}:${session.playlistIndex}:${session.gameHistory.length}`
      : null;

  const open = token !== null && token !== seenToken;

  const markSeen = useCallback(() => {
    if (!token) return;
    writeSeen(token);
    setSeenToken(token);
  }, [token]);

  // Ein beendetes Playlist-Spiel ohne sichtbaren Uebergang (Spiel abgebrochen,
  // Seite neu geladen) darf den Marker nicht dauerhaft blockieren: Sobald sich
  // die Historie wieder aendert, entsteht ein neuer Token.
  useEffect(() => {
    if (!session) setSeenToken(null);
  }, [session]);

  const goToGame = useCallback(
    (gameId: string) => {
      resetTvView();
      party.startGame(gameId, true);
      // `?party=true` ist das Signal fuer GameBackTarget: Der Zurueck-Weg
      // fuehrt in die Party-Lobby, nicht in den Spiele-Hub.
      navigate(`/games/${gameId}?party=true`);
    },
    [party, navigate]
  );

  // Advancing changes the session synchronously. Keep the completed index for
  // the TV rules step, even once the store points at the upcoming game.
  const [ready, setReady] = useState<{ gameId: string; finishedIndex: number } | null>(null);
  const nextIndex = session
    ? nextFittingIndex(session.playlist, session.playlistIndex + 1, session.players.length)
    : -1;

  const advanceTo = useCallback((index: number) => {
    if (!session) return;
    const target = index < 0 ? session.playlist.length : index;
    for (let i = session.playlistIndex; i < target; i++) party.advancePlaylist();
  }, [party, session]);

  const handleContinue = useCallback(() => {
    if (!session || nextIndex < 0) return;
    const id = session.playlist[nextIndex];
    markSeen();
    advanceTo(nextIndex);
    if (getRulesIntro() && tv?.hasViewer) {
      setTvView("rules");
      setReady({ gameId: id, finishedIndex: session.playlistIndex });
      return;
    }
    goToGame(id);
  }, [session, nextIndex, markSeen, advanceTo, tv, goToGame]);

  const handleReadyStart = useCallback(() => {
    if (!ready) return;
    setReady(null);
    goToGame(ready.gameId);
  }, [ready, goToGame]);

  const handleFinish = useCallback(() => {
    markSeen();
    advanceTo(-1);
    navigate("/party?finale=1");
  }, [markSeen, advanceTo, navigate]);

  /**
   * Den Zwischenstand bewusst auf den Fernseher holen.
   *
   * Zwischen zwei Spielen laeuft keine Spiel-Bruecke mehr — der Zustand muss
   * also von hier aus auf die Leitung. `phase: 'between'` loest drueben die
   * Nacht-Route aus.
   */
  const handleShowOnTv = useCallback(() => {
    setTvView("between");
    if (!tv?.isActive || !session) return;
    const partyNight = buildPartyNightState(
      session,
      (id) => partyGameName(id, i18n.language),
      "between",
    );
    tv.broadcastTV("tv-state", {
      game: "lobby",
      phase: "idle",
      lang: i18n.language,
      players: partyNight.standings.map((p) => ({
        name: p.name, score: p.points, color: p.color, avatar: p.avatar,
      })),
      gameHistory: session.gameHistory,
      partyNight,
    });
  }, [tv, session, i18n.language]);

  const handlePause = useCallback(() => {
    markSeen();
    // A resumed evening starts with the unplayed game, never the one just scored.
    if (!ready) advanceTo(nextIndex);
    navigate("/party");
  }, [markSeen, navigate, ready, advanceTo, nextIndex]);

  const handleSkipNext = useCallback(() => {
    if (!session) return;
    const skipped = ready ? session.playlistIndex : nextIndex;
    const after = nextFittingIndex(session.playlist, skipped + 1, session.players.length);
    markSeen();
    advanceTo(after);
    // Let the lobby check access again before starting a replacement game.
    navigate(after < 0 ? "/party?finale=1" : "/party");
  }, [session, ready, nextIndex, markSeen, advanceTo, navigate]);

  if (!session || session.playMode === 'controllers' || (!open && !ready)) return null;

  return (
    <PartyInterstitial
      open
      session={session}
      onContinue={handleContinue}
      onPause={handlePause}
      onFinish={handleFinish}
      onSkipNext={handleSkipNext}
      onShowOnTv={handleShowOnTv}
      finishedIndex={ready?.finishedIndex}
      nextIndex={nextIndex}
      readyGameId={ready?.gameId}
      onReadyStart={handleReadyStart}
    />
  );
}
