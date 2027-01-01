import { useEventCallback } from "@/hooks/useEventCallback";
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy, Check, ArrowLeft, Users, Crown, CircleDot, UserMinus,
  Share2, Play, Plus, Wifi, WifiOff, Loader2, Sparkles,
} from "lucide-react";
import { useGameRoom, getSavedRoom, getRoomHistory, removeFromRoomHistory, type RoomPlayer } from "./useGameRoom";
import { useOpenRooms, broadcastRoomCreated, broadcastRoomClosed, broadcastRoomUpdated } from "./useOpenRooms";
import { usePartyAccess } from "@/hooks/usePartyAccess";
import { useAuthContext } from "@/components/auth/auth-context";
import { getBaseUrl } from "@/lib/platform";
import { playableGames } from "@/lib/playable-games";
import { visibleGames } from "@/lib/app-switches";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import EventInvite from "./EventInvite";
import { eventGameMessage, eventRoundFor } from "./event-game-invite";
import { shareGameMessage } from "./share-game-message";
import { availabilityLabel, roomGameAvailability } from "./room-availability";
import RoomGameTile from "./RoomGameTile";
import { useTVContext } from "@/contexts/useTVContext";
import { onlineRoomLobbyState } from "@/games/tv/tv-lobby-state";

const EP = {
  bg: "#0a0e14", surface1: "#151a21", surface2: "#1b2028", surface3: "#20262f",
  neonPurple: "#df8eff", neonPink: "#ff6b98", neonCyan: "#8ff5ff",
  border: "rgba(223,142,255,0.12)",
} as const;

/**
 * Nur die Emoji-Zierde lebt hier. Welche Spiele es gibt und wie sie heissen,
 * kommt aus playable-games.ts + i18n — sonst driftet die Liste von der im
 * GamesHub und im nativen Play-Reiter weg.
 */
const GAME_ICONS: Record<string, string> = {
  "bomb": "💣",
  "headup": "🧠",
  "taboo": "🚫",
  "category": "⏱️",
  "hochstapler": "🎭",
  "drueck-das-wort": "🔤",
  "wo-ist-was": "🗺️",
  "split-quiz": "🧩",
  "geteilt-gequizzt": "🔗",
  "schnellzeichner": "🎨",
  "flaschendrehen": "🍾",
  "wahrheit-pflicht": "❤️",
  "this-or-that": "↔️",
  "wer-bin-ich": "❓",
  "emoji-raten": "😀",
  "fake-or-fact": "🎲",
  "story-builder": "📖",
  "ohrwurm": "🎵",
  "pixeljagd": "🔍",
  "hitbuzzer": "🔔",
  "closeenough": "🎯",
  "pantomime": "🎭",
  "brew": "🧪",
};

const GAME_LIST = playableGames.map((g) => ({
  id: g.id,
  nameKey: g.nameKey,
  icon: GAME_ICONS[g.id] ?? "🎮",
}));

interface GameLobbyProps {
  gameId: string;
  gameName: string;
  onStart: (players: RoomPlayer[], roomCode: string, selectedGameId?: string) => void;
  onBack: () => void;
  maxPlayers?: number;
  minPlayers?: number;
}

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { type: "spring" as const, stiffness: 300, damping: 26 },
};

const playerItem = {
  initial: { opacity: 0, x: -20, scale: 0.95 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: 20, scale: 0.9 },
  transition: { type: "spring" as const, stiffness: 350, damping: 28 },
};

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <motion.button whileTap={{ scale: 0.9 }} onClick={handleCopy}
      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
      style={{ backgroundColor: copied ? "rgba(143,245,255,0.15)" : "rgba(223,142,255,0.12)", color: copied ? EP.neonCyan : EP.neonPurple }}>
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? t("common.copied") : t("common.copy")}
    </motion.button>
  );
}

function PlayerRow({ player, isCurrentHost, onKick }: { player: RoomPlayer; isCurrentHost: boolean; onKick?: () => void }) {
  const { t } = useTranslation();
  return (
    <motion.div layout {...playerItem} className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ backgroundColor: EP.surface2 }}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
        style={{ backgroundColor: player.color }}>{player.avatar}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-white font-game">{player.name}</span>
          {player.isHost && (
            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
              style={{ backgroundColor: "rgba(223,142,255,0.15)", color: EP.neonPurple }}>
              <Crown className="h-2.5 w-2.5" /> {t("nativeExtra.gameLobby.host")}
            </span>
          )}
          {player.isPremium && (
            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
              style={{ backgroundColor: "rgba(249,202,36,0.15)", color: "#f9ca24" }}>
              <Crown className="h-2.5 w-2.5" /> {t("nativeExtra.gameLobby.premiumBadge")}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {player.isReady ? (
          <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: EP.neonCyan }}>
            <CircleDot className="h-3.5 w-3.5" /> {t("nativeExtra.gameLobby.ready")}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs font-semibold text-white/30">
            <CircleDot className="h-3.5 w-3.5" /> {t("nativeExtra.gameLobby.waiting")}
          </span>
        )}
        {isCurrentHost && !player.isHost && onKick && (
          <motion.button whileTap={{ scale: 0.85 }} onClick={onKick} className="rounded-lg p-1.5 transition-colors hover:bg-red-500/10">
            <UserMinus className="h-4 w-4 text-red-400/60 hover:text-red-400" />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}

type LobbyView = "menu" | "create" | "join" | "lobby";

export function GameLobby({ gameId, gameName, onStart, onBack }: GameLobbyProps) {
  const { t, i18n } = useTranslation();
  const [shareFeedback, setShareFeedback] = useState('');
  const navigate = useNavigate();
  // Read name and room from URL params (for personalized invite links)
  const urlParams = new URLSearchParams(useLocation().search);
  // Invite links may omit the name (the native room sheet only collects the
  // six character code). Reuse the last local player name so the join action
  // completes immediately instead of closing the sheet and leaving the guest
  // stranded on an empty join form.
  const urlName = urlParams?.get('name') || (() => {
    try { return localStorage.getItem('eventbliss_player_name') || ''; } catch { return ''; }
  })();
  const urlRoom = urlParams?.get('room') || '';

  const [view, setView] = useState<LobbyView>(urlRoom ? "join" : "menu");
  const [joinCode, setJoinCode] = useState(urlRoom);
  const [targetRoomCode, setTargetRoomCode] = useState(urlRoom.toUpperCase().trim());
  const [joinName, setJoinName] = useState(() => urlName || t("nativeExtra.gameLobby.defaultPlayerName"));
  const [hostName, setHostName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedGame, setSelectedGame] = useState(gameId);
  const [selectedGames, setSelectedGames] = useState<string[]>([gameId]);
  const [showGamePicker, setShowGamePicker] = useState(false);

  const { isPremium } = usePartyAccess();
  const { user } = useAuthContext();
  const { room, players, roomHasPremium, isHost, myPlayerId, createRoom, joinRoom, leaveRoom, setReady, selectGames, startGame, kickPlayer, error, connection } = useGameRoom();
  const openRooms = useOpenRooms();
  const roomMatchesTarget = !!room && room.roomCode === targetRoomCode;
  useEffect(() => {
    if (roomMatchesTarget && connection === 'connected' && view === 'join') setView('lobby');
  }, [roomMatchesTarget, connection, view]);

  // Join failed (e.g. room not found) — drop back to the join form instead
  // of showing an empty lobby.
  useEffect(() => {
    if (view === "lobby" && !room && error) setView("join");
  }, [view, room, error]);

  // Sync selectedGame with room's gameId (host may switch game in lobby)
  useEffect(() => {
    if (room?.gameId && room.gameId !== selectedGame && !isHost) {
      setSelectedGame(room.gameId);
    }
    const ids = room?.settings?.selectedGameIds;
    if (Array.isArray(ids)) {
      const valid = ids.filter((id): id is string => typeof id === 'string' && playableGames.some(g => g.id === id));
      if (valid.length) setSelectedGames(valid);
    } else if (room?.gameId) setSelectedGames([room.gameId]);
  }, [room.gameId, isHost, selectedGame, room?.settings?.selectedGameIds]);

  const savedRoom = getSavedRoom();
  const selectedConfig = playableGames.find(g => g.id === selectedGame);
  const minPlayers = Math.max(2, selectedConfig?.minPlayers ?? 2);
  const maxPlayers = selectedConfig?.maxPlayers ?? 30;
  // Ein Spiel, das in dieser Besetzung nicht laufen kann, ist nicht waehlbar und nicht startbar.
  const availabilityFor = useCallback((id: string) => roomGameAvailability(id, players, room?.hostId ?? '', {
    controllerParty: !!room?.settings.controllerParty, hostPremium: roomHasPremium,
  }), [players, room?.hostId, room?.settings.controllerParty, roomHasPremium]);
  const selectedAvailability = availabilityFor(selectedGame);
  const selectedUnavailable = availabilityLabel(t, selectedAvailability);
  const allReady = connection === 'connected' && selectedAvailability.startable && players.length >= minPlayers && players.length <= maxPlayers && players.every((p) => p.isReady);

  // Übersetzte Spielnamen, einmal je Sprachwechsel statt je Render.
  // A hidden game stays in the list while it is the one already chosen or the
  // room runs it, so a room that exists keeps showing its own game's name.
  const hiddenGames = useHiddenGames();
  const gameList = useMemo(
    () => visibleGames(GAME_LIST, hiddenGames).concat(GAME_LIST.filter((g) => hiddenGames.has(g.id) && (g.id === selectedGame || g.id === room?.gameId)))
      .map((g) => ({ ...g, name: t(g.nameKey) })),
    [t, hiddenGames, selectedGame, room?.gameId]
  );

  // Rejoin a saved room
  const handleRejoin = useCallback(async () => {
    if (!savedRoom) return;
    setTargetRoomCode(savedRoom.roomCode);
    setIsLoading(true);
    const name = hostName.trim() || joinName.trim() || t("nativeExtra.gameLobby.defaultPlayerName");
    try { await joinRoom(savedRoom.roomCode, name, isPremium); setView("lobby"); } catch { /* Session displays error. */ } finally { setIsLoading(false); }
  }, [savedRoom, joinRoom, hostName, joinName, isPremium, t]);

  const handleCreate = useCallback(async () => {
    if (!hostName.trim()) return;
    setIsLoading(true);
    try {
      // A NEW room never opens with a hidden game (the join screen passes a placeholder id).
      const firstGame = hiddenGames.has(gameId) ? visibleGames(GAME_LIST, hiddenGames)[0]?.id ?? gameId : gameId;
      if (firstGame !== gameId) { setSelectedGame(firstGame); setSelectedGames([firstGame]); }
      const code = await createRoom(firstGame, isPremium, hostName.trim());
      setTargetRoomCode(code);
      broadcastRoomCreated({ roomCode: code, gameId: firstGame, hostName: hostName.trim(), playerCount: 1, timestamp: Date.now() });
      setView("lobby");
    } catch { /* Session displays error. */ } finally { setIsLoading(false); }
  }, [createRoom, gameId, hostName, isPremium, hiddenGames]);

  const handleJoin = useCallback(async () => {
    if (!joinName.trim() || !joinCode.trim()) return;
    setTargetRoomCode(joinCode.toUpperCase().trim());
    setIsLoading(true);
    try { await joinRoom(joinCode, joinName.trim(), isPremium); localStorage.setItem('eventbliss_player_name', joinName.trim()); setView("lobby"); } catch { /* Session displays error. */ } finally { setIsLoading(false); }
  }, [joinRoom, joinCode, joinName, isPremium]);

  // Auto-join if name + room come from URL (personalized invite link)
  const joinFromLink = useEventCallback(() => {
    if (urlRoom && view === "join" && !roomMatchesTarget) {
      handleJoin();
    }
  });
  useEffect(() => joinFromLink(), [joinFromLink]);

  // When game starts (for guests): auto-navigate to the SAME game the host selected.
  // CRITICAL: Use room.gameId (from host's broadcast), NOT local selectedGame.
  const navigatedSession = useRef('');
  const enterRunningGame = useEventCallback(() => {
    if (room?.status === 'lobby') navigatedSession.current = '';
    if (roomMatchesTarget && connection === "connected" && room?.status === "playing" && room.roomCode && navigatedSession.current !== room.sessionId) {
      navigatedSession.current = room.sessionId;
      onStart(players, room.roomCode, room.gameId || selectedGame);
    }
  });
  useEffect(() => enterRunningGame(), [roomMatchesTarget, connection, room?.status, room?.sessionId, room?.gameId, enterRunningGame]);

  const handleStart = useCallback(async () => {
    if (!isHost || !allReady || !room) return;
    if (!await startGame(selectedGame)) return;
    // Remove from public discovery — the room is no longer waiting in lobby.
    broadcastRoomClosed(room.roomCode);
    // The shared-room effect above is the single navigation path.
  }, [isHost, allReady, room, startGame, selectedGame]);

  const handleLeave = useCallback(() => {
    if (isHost && room) broadcastRoomClosed(room.roomCode);
    leaveRoom();
    setView("menu");
  }, [leaveRoom, isHost, room]);

  // Keep the public discovery entry's player count fresh (host only)
  useEffect(() => {
    if (isHost && room && room.status === "lobby" && players.length > 0) {
      broadcastRoomUpdated({ roomCode: room.roomCode, playerCount: players.length });
    }
  }, [isHost, room?.roomCode, room?.status, players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fernseher-Wartebereich (Host): Spieler, QR auf /games?room=CODE und das
  // gewaehlte Spiel. Nur im Wartezustand — sobald das Spiel laeuft, sendet
  // die Spiel-Bruecke.
  const tv = useTVContext();
  const tvLobby = useMemo(() => {
    if (!isHost || !room || room.status !== "lobby") return null;
    return onlineRoomLobbyState({
      roomCode: room.roomCode,
      players,
      hostId: room.hostId,
      baseUrl: getBaseUrl(),
      nextGame: selectedConfig ? { id: selectedConfig.id, name: t(selectedConfig.nameKey), minPlayers, maxPlayers } : null,
      hostPremium: roomHasPremium,
    });
  }, [isHost, room, players, selectedConfig, minPlayers, maxPlayers, roomHasPremium, t]);
  const tvLobbyJson = tvLobby ? JSON.stringify(tvLobby) : "";
  useEffect(() => {
    if (!tvLobby || !tv?.isActive) return;
    tv.broadcastTV("tv-state", { game: "lobby", phase: "idle", lang: i18n.language, lobby: tvLobby });
  }, [tvLobbyJson, tv?.isActive, i18n.language]); // eslint-disable-line react-hooks/exhaustive-deps

  const me = players.find((p) => p.id === myPlayerId);
  const myReady = me?.isReady ?? false;

  const handleToggleReady = useCallback(() => {
    setReady(!myReady);
  }, [myReady, setReady]);

  const eventRound = isHost ? eventRoundFor(room, user?.id) : undefined;
  const handleShare = useCallback(async () => {
    if (!room) return;
    if (eventRound) {
      setShareFeedback('');
      const result = await shareGameMessage(eventGameMessage(eventRound, room, getBaseUrl(), t, i18n.language));
      if (result === 'copied') setShareFeedback(t('eventGame.copied'));
      if (result === 'failed') setShareFeedback(t('eventGame.shareFailed'));
      return;
    }
    const url = `${getBaseUrl()}/games?room=${room.roomCode}`;
    if (navigator.share) {
      navigator.share({
        title: `${gameName} - EventBliss`,
        text: t("nativeExtra.gameLobby.shareText", { code: room.roomCode }),
        url,
      });
    } else { navigator.clipboard.writeText(url); }
  }, [room, gameName, t, eventRound, i18n.language]);

  return (
    <div className="h-full min-h-0 overflow-y-auto overscroll-contain px-4 py-6 pb-36" style={{ backgroundColor: EP.bg }}>
      <div className="mx-auto max-w-md space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <motion.button whileTap={{ scale: 0.9 }}
            data-testid="room-back" aria-label={t('common.back')}
            onClick={eventRound ? () => navigate(-1) : view === "lobby" ? handleLeave : view === "menu" ? onBack : () => { if (isLoading) leaveRoom(); setView("menu"); }}
            className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: EP.surface2 }}>
            <ArrowLeft className="h-5 w-5 text-white/60" />
          </motion.button>
          <div>
            <h1 className="text-lg font-extrabold font-game" style={{ color: EP.neonPurple }}>{t("nativeExtra.gameLobby.title")}</h1>
            <p className="break-words text-xs text-white/70 font-['Be_Vietnam_Pro']">{eventRound?.name ?? gameName}</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {room ? <Wifi className="h-4 w-4" style={{ color: EP.neonCyan }} /> : <WifiOff className="h-4 w-4 text-white/20" />}
          </div>
        </div>

        <AnimatePresence>
          {room?.settings.recoveredAfterReload === true && (
            <p role="status" className="rounded-xl bg-white/5 px-4 py-3 text-sm text-white/70">{t('nativeExtra.gameLobby.recoveredAfterReload')}</p>
          )}
          {error && (
            <motion.div {...fadeUp} className="rounded-xl px-4 py-3 text-sm font-medium"
              style={{ backgroundColor: "rgba(255,107,152,0.12)", color: EP.neonPink }}>{error}</motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* MENU */}
          {view === "menu" && (
            <motion.div key="menu" {...fadeUp} className="space-y-4">
              {/* Rejoin saved room banner */}
              {savedRoom && savedRoom.gameId === gameId && (
                <motion.button whileTap={{ scale: 0.97 }} onClick={handleRejoin}
                  className="w-full rounded-2xl p-4 text-left flex items-center gap-4"
                  style={{ backgroundColor: "rgba(143,245,255,0.08)", border: "1px solid rgba(143,245,255,0.25)" }}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ background: `linear-gradient(135deg, ${EP.neonCyan}, ${EP.neonPurple})` }}>
                    <Wifi className="h-6 w-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold font-game" style={{ color: EP.neonCyan }}>
                      {t("nativeExtra.gameLobby.activeRoom", { code: savedRoom.roomCode })}
                    </p>
                    <p className="text-xs text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.tapToRejoin")}</p>
                  </div>
                </motion.button>
              )}

              {/* Room History */}
              {(() => {
                const history = getRoomHistory().filter(r => r.roomCode !== savedRoom?.roomCode);
                if (history.length === 0) return null;
                return (
                  <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/30">{t("nativeExtra.gameLobby.recentRooms")}</span>
                    {history.map(r => (
                      <div key={r.roomCode} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ backgroundColor: EP.surface2 }}>
                        <span className="text-sm font-bold tracking-wider" style={{ color: EP.neonPurple }}>{r.roomCode}</span>
                        <span className="text-xs text-white/30 flex-1">{new Date(r.timestamp).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}</span>
                        <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setJoinCode(r.roomCode); setView("join"); }}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold" style={{ backgroundColor: `${EP.neonCyan}15`, color: EP.neonCyan }}>
                          {t("nativeExtra.gameLobby.join")}
                        </motion.button>
                        <motion.button whileTap={{ scale: 0.9 }} onClick={() => { removeFromRoomHistory(r.roomCode); }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold text-white/20 hover:text-[#ff6e84] transition-colors">
                          ✕
                        </motion.button>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setView("create")}
                className="w-full rounded-2xl p-5 text-left" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl"
                    style={{ background: `linear-gradient(135deg, ${EP.neonPurple}, ${EP.neonPink})` }}>
                    <Plus className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white font-game">{t("nativeExtra.gameLobby.createRoom")}</p>
                    <p className="text-xs text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.createRoomSub")}</p>
                  </div>
                </div>
              </motion.button>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={() => setView("join")}
                className="w-full rounded-2xl p-5 text-left" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl"
                    style={{ background: `linear-gradient(135deg, ${EP.neonCyan}, ${EP.neonPurple})` }}>
                    <Users className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white font-game">{t("nativeExtra.gameLobby.joinRoomTitle")}</p>
                    <p className="text-xs text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.joinRoomSub")}</p>
                  </div>
                </div>
              </motion.button>

              {/* Open Rooms Discovery */}
              {openRooms.length > 0 && (
                <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: EP.surface1, border: `1px solid rgba(143,245,255,0.12)` }}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 rounded-full bg-[#8ff5ff] animate-pulse" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8ff5ff]">{t("nativeExtra.gameLobby.openRooms")}</span>
                  </div>
                  {openRooms.map(r => (
                    <motion.button key={r.roomCode} whileTap={{ scale: 0.97 }}
                      onClick={() => { setJoinCode(r.roomCode); setView("join"); }}
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                      style={{ backgroundColor: EP.surface2 }}>
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#df8eff]/20 to-[#8ff5ff]/20 flex items-center justify-center text-xs font-bold text-[#df8eff]">
                        {r.hostName.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{r.hostName}</p>
                        <p className="text-[10px] text-[#a8abb3]">{t("nativeExtra.gameLobby.playerCount", { players: r.playerCount })}</p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ backgroundColor: `${EP.neonCyan}15`, color: EP.neonCyan }}>
                        {t("nativeExtra.gameLobby.join")}
                      </span>
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* CREATE */}
          {view === "create" && (
            <motion.div key="create" {...fadeUp} className="space-y-5">
              {!isPremium ? (
                <div className="rounded-2xl p-6 text-center space-y-4" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                  <Crown className="w-12 h-12 mx-auto text-[#fbbf24]" style={{ filter: 'drop-shadow(0 0 15px rgba(251,191,36,0.4))' }} />
                  <h3 className="text-lg font-bold text-white">{t("nativeExtra.gameLobby.premiumTitle")}</h3>
                  <p className="text-sm text-white/40">{t("nativeExtra.gameLobby.premiumSub")}</p>
                  <a href="/premium" className="inline-block px-6 py-3 rounded-full text-sm font-bold text-white"
                    style={{ background: `linear-gradient(135deg, ${EP.neonPurple}, ${EP.neonPink})`, boxShadow: `0 0 20px rgba(223,142,255,0.3)` }}>
                    {t("nativeExtra.gameLobby.getPremium")}
                  </a>
                </div>
              ) : (
                <div className="rounded-2xl p-5 space-y-4" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.yourName")}</span>
                    <input type="text" value={hostName} onChange={(e) => setHostName(e.target.value)} placeholder={t("nativeExtra.gameLobby.hostNamePlaceholder")} maxLength={20}
                      className="mt-2 w-full rounded-xl border px-4 py-3 text-sm font-medium text-white placeholder:text-white/20 focus:outline-none focus:ring-2"
                      style={{ backgroundColor: EP.surface3, borderColor: EP.border }} />
                  </label>
                  <motion.button whileTap={{ scale: 0.96 }} disabled={!hostName.trim() || isLoading} onClick={handleCreate}
                    className="w-full rounded-xl py-3.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
                    style={{ background: `linear-gradient(135deg, ${EP.neonPurple}, ${EP.neonPink})` }}>
                    {isLoading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : t("nativeExtra.gameLobby.createRoom")}
                  </motion.button>
                </div>
              )}
            </motion.div>
          )}

          {/* JOIN */}
          {view === "join" && (
            <motion.div key="join" {...fadeUp} className="space-y-5">
              <div className="rounded-2xl p-5 space-y-4" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.yourName")}</span>
                  <input type="text" value={joinName} onChange={(e) => setJoinName(e.target.value)} placeholder={t("nativeExtra.gameLobby.joinNamePlaceholder")} maxLength={20}
                    className="mt-2 w-full rounded-xl border px-4 py-3 text-sm font-medium text-white placeholder:text-white/20 focus:outline-none"
                    style={{ backgroundColor: EP.surface3, borderColor: EP.border }} />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.roomCode")}</span>
                  <input type="text" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                    placeholder={t("nativeExtra.gameLobby.roomCodePlaceholder")} maxLength={6}
                    className="mt-2 w-full rounded-xl border px-4 py-3 text-center text-lg font-extrabold tracking-[0.3em] text-white placeholder:text-white/20 placeholder:tracking-[0.2em] placeholder:font-normal placeholder:text-sm focus:outline-none"
                    style={{ backgroundColor: EP.surface3, borderColor: EP.border }} />
                </label>
                <motion.button whileTap={{ scale: 0.96 }} disabled={!joinName.trim() || joinCode.length !== 6 || isLoading}
                  onClick={handleJoin} className="w-full rounded-xl py-3.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
                  style={{ background: `linear-gradient(135deg, ${EP.neonCyan}, ${EP.neonPurple})` }}>
                  {isLoading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : t("nativeExtra.gameLobby.join")}
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* LOBBY */}
          {view === "lobby" && room && (
            <motion.div key="lobby" {...fadeUp} className="space-y-4">
              <div className="relative rounded-2xl p-5 text-center" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                <div className="pointer-events-none absolute inset-0 rounded-2xl"
                  style={{ background: `radial-gradient(ellipse at center, ${EP.neonPurple}08, transparent 70%)` }} />
                <p className="text-xs font-semibold uppercase tracking-wider text-white/40 font-['Be_Vietnam_Pro'] mb-2">{t("nativeExtra.gameLobby.roomCode")}</p>
                <p className="text-4xl font-extrabold tracking-[0.25em] font-game" style={{ color: EP.neonPurple }}>
                  {room.roomCode}
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <CopyButton text={room.roomCode} />
                  <motion.button data-testid="room-share" disabled={connection !== 'connected'} whileTap={{ scale: 0.9 }} onClick={handleShare}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: "rgba(143,245,255,0.12)", color: EP.neonCyan }}>
                    <Share2 className="h-3.5 w-3.5" /> {t(eventRound ? "eventGame.share" : "common.share")}
                  </motion.button>
                </div>
                {shareFeedback && <p role="status" className="mt-2 text-sm text-white">{shareFeedback}</p>}
              </div>

              <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-white/40 font-['Be_Vietnam_Pro']">{t("nativeExtra.gameLobby.playersHeading")}</h2>
                  <span className="text-xs font-bold font-['Be_Vietnam_Pro']" style={{ color: EP.neonCyan }}>{players.length}/{maxPlayers}</span>
                </div>
                <AnimatePresence initial={false}>
                  {players.map((p) => (
                    <PlayerRow key={p.id} player={p} isCurrentHost={isHost}
                      onKick={isHost && !p.isHost ? () => kickPlayer(p.id) : undefined} />
                  ))}
                </AnimatePresence>
                {players.length < maxPlayers && (
                  <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed py-3 text-xs text-white/20"
                    style={{ borderColor: "rgba(223,142,255,0.1)" }}>
                    <Users className="h-4 w-4" /> {t("nativeExtra.gameLobby.waitingForPlayers")}
                  </div>
                )}
              </div>

              {/* Premium sharing banner */}
              <AnimatePresence>
                {roomHasPremium ? (
                  <motion.div {...fadeUp} className="flex items-center gap-3 rounded-2xl px-4 py-3"
                    style={{ backgroundColor: "rgba(249,202,36,0.08)", border: "1px solid rgba(249,202,36,0.2)" }}>
                    <Sparkles className="h-5 w-5 flex-shrink-0" style={{ color: "#f9ca24" }} />
                    <p className="text-xs font-semibold font-['Be_Vietnam_Pro']" style={{ color: "#f9ca24" }}>
                      {t("nativeExtra.gameLobby.premiumUnlocked")}
                    </p>
                  </motion.div>
                ) : (
                  <motion.div {...fadeUp} className="flex items-center gap-3 rounded-2xl px-4 py-3"
                    style={{ backgroundColor: "rgba(223,142,255,0.06)", border: `1px solid ${EP.border}` }}>
                    <Crown className="h-5 w-5 flex-shrink-0" style={{ color: EP.neonPurple }} />
                    <p className="text-[11px] text-white/40 font-['Be_Vietnam_Pro']">
                      {t("nativeExtra.gameLobby.premiumTip")}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Game Picker — Host can switch games */}
              {isHost && (
                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: EP.surface1, border: `1px solid ${EP.border}` }}>
                  <motion.button whileTap={{ scale: 0.98 }} onClick={() => setShowGamePicker(v => !v)}
                    className="flex w-full items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Play className="h-4 w-4" style={{ color: EP.neonPurple }} />
                      <span className="text-xs font-semibold text-white/70">
                        {t("nativeExtra.gameLobby.gamePrefix")}{" "}
                        <strong style={{ color: EP.neonPurple }}>{gameList.find(g => g.id === selectedGame)?.name || gameName}</strong>
                      </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: EP.neonCyan }}>{t("nativeExtra.gameLobby.switchGame")}</span>
                  </motion.button>
                  <AnimatePresence>
                    {showGamePicker && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 28 }} className="overflow-hidden">
                        <div className="px-3 pb-3 grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                          {gameList.map(g => (
                            <RoomGameTile key={g.id} id={g.id} name={g.name} icon={g.icon} chosen={selectedGames.includes(g.id)}
                              availability={availabilityFor(g.id)} onToggle={() => {
                                const next = selectedGames.includes(g.id)
                                  ? selectedGames.filter(id => id !== g.id)
                                  : [...selectedGames, g.id];
                                if (!next.length) return;
                                setSelectedGames(next);
                                setSelectedGame(next[0]);
                                selectGames(next);
                              }} />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Event invite section */}
              {user && isHost && (
                <EventInvite roomCode={room.roomCode} gameId={selectedGame} />
              )}

              {/* Spacer for fixed bottom buttons */}
              <div className="h-28" />

              {/* TV Screen Link */}
              {isHost && room && (
                <div className="rounded-xl p-3 text-center" style={{ backgroundColor: "rgba(143,245,255,0.06)", border: "1px solid rgba(143,245,255,0.15)" }}>
                  <p className="text-[10px] uppercase tracking-wider text-[#a8abb3] font-bold mb-1">📺 {t("nativeExtra.gameLobby.tvScreenHint")}</p>
                  <p className="text-xs font-bold text-[#8ff5ff] font-['Be_Vietnam_Pro']">{getBaseUrl()}/tv/{room.roomCode}</p>
                </div>
              )}

              <div className="flex items-center justify-center gap-2 text-[10px] text-white/20 font-['Be_Vietnam_Pro']">
                <div className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ backgroundColor: EP.neonCyan }} />
                {t("nativeExtra.gameLobby.realtimeActive")}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Fixed bottom action buttons — always visible on mobile */}
      {view === "lobby" && room && (
        <div className="fixed bottom-0 left-0 right-0 z-30 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 bg-gradient-to-t from-[#0a0e14] via-[#0a0e14]/95 to-transparent">
          <div className="max-w-md mx-auto space-y-2">
            <motion.button whileTap={{ scale: 0.96 }} onClick={handleToggleReady}
              className="w-full rounded-xl py-3.5 text-sm font-bold transition-all"
              style={{
                backgroundColor: myReady ? "rgba(143,245,255,0.15)" : EP.surface2,
                color: myReady ? EP.neonCyan : "rgba(255,255,255,0.6)",
                border: `1px solid ${myReady ? "rgba(143,245,255,0.3)" : EP.border}`,
              }}>
              {myReady ? `✓ ${t("nativeExtra.gameLobby.readyDone")}` : t("nativeExtra.gameLobby.readyUp")}
            </motion.button>
            {isHost && selectedUnavailable && (
              <p role="status" data-testid="selected-game-unavailable"
                className="rounded-xl px-3 py-2 text-center text-xs font-semibold text-white/80"
                style={{ backgroundColor: EP.surface2, border: `1px solid ${EP.neonPink}40` }}>
                {gameList.find(g => g.id === selectedGame)?.name || gameName}: {selectedUnavailable}
              </p>
            )}
            {isHost && (
              <motion.button whileTap={allReady ? { scale: 0.96 } : {}}
                disabled={!allReady} onClick={handleStart}
                className="w-full rounded-xl py-4 text-sm font-extrabold text-white transition-all disabled:opacity-30"
                style={{
                  background: allReady ? `linear-gradient(135deg, ${EP.neonPurple}, ${EP.neonPink})` : EP.surface3,
                  boxShadow: allReady ? `0 0 24px ${EP.neonPurple}40` : "none",
                }}>
                <span className="flex items-center justify-center gap-2">
                  <Play className="h-5 w-5" />
                  {allReady
                    ? t("nativeExtra.gameLobby.startGame")
                    : selectedUnavailable
                      ? selectedUnavailable
                    : players.length < minPlayers || players.length > maxPlayers
                      ? `${players.length} / ${minPlayers}–${maxPlayers}`
                      : t("nativeExtra.gameLobby.notReadyCount", { players: players.filter((p) => !p.isReady).length })}
                </span>
              </motion.button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default GameLobby;
