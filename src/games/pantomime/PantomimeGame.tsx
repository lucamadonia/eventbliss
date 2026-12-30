import { GameStage, StageHeader } from '../ui/GameStage';
import './theater.css';
import OnlineWaiting from '../multiplayer/OnlineWaiting';
/**
 * OHNE WORTE — Pantomime.
 *
 * Ein Spieler stellt einen Begriff stumm dar, sein Team rät. Zwei Teams
 * wechseln sich ab, wer am Ende mehr Treffer hat, gewinnt.
 *
 * Aufbau nach `TabooGame.tsx` — das einzige Spiel mit echten Teams und dem
 * Muster „einer macht vor, sein Team rät": zwei gemischte Teams, ein
 * Darsteller-Index je Team, Rotation beim Zugende.
 *
 * DREI DINGE, DIE HIER BESONDERS SIND:
 *
 * 1. **Die Herausforderungen.** Vor jedem Zug wird eine angeboten — „stell
 *    alles mit einem Kochlöffel dar", „nur eine Hand", „in Zeitlupe". Annehmen
 *    verdoppelt alle Treffer des Zuges, Ablehnen kostet nichts, Scheitern auch
 *    nicht. Die Ziehung steckt in `pantomime-extras.ts` und ist dort getestet.
 *
 * 2. **Der Begriff darf NIE auf den Fernseher.** Alle schauen auf den
 *    Fernseher — stünde der Begriff dort, wäre das Spiel in derselben Sekunde
 *    vorbei. Der Fernseher bekommt Team, Darsteller, Uhr und die
 *    Herausforderung, sonst nichts. Gleiche Regel wie bei NAH DRAN.
 *
 * 3. **Die 18+-Kategorie hängt am freigeschalteten Bereich.** Ohne
 *    `useDrinkingMode().isActivated` erscheint sie weder in der Auswahl noch im
 *    Kartenstapel — die Entscheidung fällt einmal in `getPantomimeCategories()`,
 *    damit beides nicht auseinanderlaufen kann.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Drama,
  Check,
  ChevronRight,
  SkipForward,
  Clock,
  Trophy,
  Sparkles,
  Shuffle,
} from 'lucide-react';
import { useHaptics } from '@/hooks/useHaptics';
import { useDrinkingMode } from '@/hooks/useDrinkingMode';
import { useGameTimer } from '../engine/TimerSystem';
import { PlayerSetup, type PlayerSetupPlayer } from '../ui/PlayerSetup';
import { ActivePlayerBanner } from '../ui/ActivePlayerBanner';
import { useTVGameBridge } from '@/hooks/useTVGameBridge';
import { useBackGuard } from '@/lib/back-guard';
import { GameSetupBackLink } from '../ui/GameSetupBackLink';
import { hasShellBackButton } from '../ui/shell-back';
import { useSnapshotSlot, saveSnapshot, loadSnapshot, clearSnapshot } from '../ui/useGameSnapshot';
import { recoverPantomimeTurn } from './recovery';
import type { OnlineGameProps } from '../multiplayer/OnlineGameTypes';
import {
  getPantomimeCategories,
  getPantomimeWords,
  preloadPantomimeWords,
  type PantomimeCategory,
  type PantomimeCategoryId,
} from '../content/pantomime-words';
import { drawExtra, scoreTurn, FETCH_SECONDS, type Extra } from './pantomime-extras';
import { useInitialRoster } from '@/games/ui/useInitialRoster';
import {
  assignTeams,
  shuffleTeams,
  flipTeam,
  canPlay,
  splitByTeam,
  teamSizes,
  type TeamMap,
} from './pantomime-teams';
import { PANTOMIME_MIX_ASSET, PANTOMIME_THEME_ASSETS } from './pantomime-theme-assets';
import { removeFromPantomime } from './roster-change';
import { useRemovedPlayers } from '../multiplayer/useRemovedPlayers';
import { useSeatHandover } from '../multiplayer/useGuestHandover';
import { localGuestIds } from '../ui/guest-handover';
import { serverClock } from '../party/scene-clock';
import { planPhaseStart } from '../party/phase-gate';
import { usePhaseGate } from '../party/usePhaseGate';
import { playerGlow } from '@/lib/party-motion';
import { pantomimeHandoverSeat, pantomimeTvRoster, showsActorView, turnClockShouldRun } from './pantomime-guests';
import { PremiumImageChoiceCard } from '../ui/PremiumImageChoiceCard';

/**
 * Farbwelt Bühne: tiefes Aubergine als Saal, Scheinwerfergold für den
 * Darsteller, Pink und Türkis für die beiden Teams.
 */
const PM = {
  bg: '#0C0A14',
  elevated: '#141020',
  surface: '#1E1730',
  text: '#F5F3FF',
  dim: '#A79FC0',
  gold: '#FBBF24',
  teamA: '#F472B6',
  teamB: '#22D3EE',
  good: '#34D399',
  bad: '#FB7185',
} as const;

type Phase = 'setup' | 'turnStart' | 'extra' | 'fetch' | 'playing' | 'turnSummary' | 'gameOver';
type ModeId = 'entspannt' | 'klassisch' | 'blitz';

const MODES: { id: ModeId; duration: number }[] = [
  { id: 'entspannt', duration: 120 },
  { id: 'klassisch', duration: 90 },
  { id: 'blitz', duration: 60 },
];

interface TeamPlayer {
  id: string;
  name: string;
}

interface Team {
  name: string;
  color: string;
  players: TeamPlayer[];
  score: number;
}

interface CardResult {
  word: string;
  result: 'correct' | 'skipped';
}

function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export default function PantomimeGame({ online }: { online?: OnlineGameProps } = {}) {
  const slot = useSnapshotSlot('pantomime', !!online);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const drinkingMode = useDrinkingMode();

  const isOnline = !!online;
  const isHost = !online || online.isHost;
  const myId = online?.myPlayerId ?? null;

  const [phase, setPhase] = useState<Phase>('setup');
  const [teams, setTeams] = useState<[Team, Team]>([
    { name: 'A', color: PM.teamA, players: [], score: 0 },
    { name: 'B', color: PM.teamB, players: [], score: 0 },
  ]);
  const [activeTeamIdx, setActiveTeamIdx] = useState<0 | 1>(0);
  const [actorIdx, setActorIdx] = useState<[number, number]>([0, 0]);
  const [mode, setMode] = useState<ModeId>('klassisch');
  const [categories, setCategories] = useState<PantomimeCategoryId[]>([]);
  const [extrasEnabled, setExtrasEnabled] = useState(true);
  /** Wie oft je Zug uebersprungen werden darf. `null` = unbegrenzt. */
  const [skipLimit, setSkipLimit] = useState<number | null>(3);
  const [skipsUsed, setSkipsUsed] = useState(0);
  const [totalRounds, setTotalRounds] = useState(5);
  const [round, setRound] = useState(1);

  const [deck, setDeck] = useState<string[]>([]);
  const [deckPos, setDeckPos] = useState(0);
  const [word, setWord] = useState<string | null>(null);
  const [turnResults, setTurnResults] = useState<CardResult[]>([]);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [extraAccepted, setExtraAccepted] = useState(false);
  const [lastExtraKind, setLastExtraKind] = useState<Extra['kind'] | undefined>(undefined);
  const [fetchLeft, setFetchLeft] = useState(FETCH_SECONDS);
  const [confirmExit, setConfirmExit] = useState(false);
  const [contentReady, setContentReady] = useState(false);

  const modeDef = useMemo(() => MODES.find((m) => m.id === mode) ?? MODES[1], [mode]);
  /** Bei der Tempo-Herausforderung zählt die halbe Zeit. */
  const turnSeconds =
    extraAccepted && extra?.halfTime ? Math.round(modeDef.duration / 2) : modeDef.duration;

  const activeTeam = teams[activeTeamIdx];
  const actor = activeTeam.players[actorIdx[activeTeamIdx]] ?? null;

  // 🔁-Gaeste am Host-Handy (sharedDevice 'turns'): Ist ein Gast Darsteller,
  // wandert das Handy vor seinem Zug verdeckt zu ihm (Halten — der Begriff
  // bleibt seinem Team verborgen) und danach zugedeckt zurueck.
  const guestIds = useMemo(() => localGuestIds(online), [online]);
  const handover = useSeatHandover(online, pantomimeHandoverSeat(phase, actor?.id, (id) => guestIds.includes(id)), { secret: true });
  /** Auf diesem Gerät den Begriff zeigen? Offline immer, online beim Darsteller (Gast erst nach „Ich bin …“). */
  const iAmActor = showsActorView({
    isOnline, myId, actorId: actor?.id, activeGuest: handover.activeGuest, handoverPaused: handover.isPaused,
  });

  // Gemeinsamer Phasenstart (Design §9): Der Host plant jeden Wechsel mit
  // Vorlauf, Handys (Snapshot) und TV (Bridge) wechseln im selben Moment.
  const [remotePhaseStartsAt, setRemotePhaseStartsAt] = useState<number | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plannedPhaseStart = useMemo(() => (online ? planPhaseStart() : serverClock.now()), [phase, round, activeTeamIdx]);
  const phaseStartsAt = online && !online.isHost ? remotePhaseStartsAt : plannedPhaseStart;
  const gate = usePhaseGate(phase, online ? phaseStartsAt : null);

  // --- Inhalte -------------------------------------------------------------
  useEffect(() => {
    void preloadPantomimeWords().finally(() => setContentReady(true));
  }, []);

  const availableCategories = useMemo<PantomimeCategory[]>(
    () => (contentReady ? getPantomimeCategories(drinkingMode.isActivated) : []),
    [contentReady, drinkingMode.isActivated],
  );

  // --- Zug -----------------------------------------------------------------
  const endTurnRef = useRef<(() => void) | null>(null);

  const handleTimeout = useCallback(() => {
    if (isOnline && !isHost) return;
    void haptics.warning();
    endTurnRef.current?.();
  }, [isOnline, isHost, haptics]);

  const timer = useGameTimer(modeDef.duration, handleTimeout, online?.isConnected !== false);
  const timerRef = useRef<ReturnType<typeof useGameTimer> | null>(null);
  timerRef.current = timer;

  const endTurn = useCallback(() => {
    timerRef.current?.pause();
    void haptics.success();
    setPhase('turnSummary');
  }, [haptics]);
  endTurnRef.current = endTurn;

  /**
   * Nächste Karte ziehen; ist der Stapel durch, geht es von vorn los.
   *
   * Die Position steht in einem Ref und NICHT allein im State: Ein
   * `setWord()` innerhalb des Updaters von `setDeckPos` wäre ein Seiteneffekt
   * an genau der Stelle, an der React den Updater erneut ausführen darf — in
   * OHRWURM ist dadurch schon einmal ein Spieler übersprungen worden. Der
   * State wird trotzdem mitgeführt, weil der Spielstand ihn braucht.
   */
  const deckPosRef = useRef(0);
  const drawWord = useCallback(() => {
    if (deck.length === 0) return;
    const pos = deckPosRef.current >= deck.length ? 0 : deckPosRef.current;
    setWord(deck[pos]);
    deckPosRef.current = pos + 1;
    setDeckPos(pos + 1);
  }, [deck]);

  const beginTurn = useCallback(() => {
    setTurnResults([]);
    setSkipsUsed(0);
    setExtraAccepted(false);
    setFetchLeft(FETCH_SECONDS);
    if (extrasEnabled) {
      const drawn = drawExtra({
        previousKind: lastExtraKind,
        teamSize: teams[activeTeamIdx].players.length,
      });
      setExtra(drawn);
      setLastExtraKind(drawn.kind);
      setPhase('extra');
    } else {
      setExtra(null);
      drawWord();
      timerRef.current?.reset(turnSeconds);
      timerRef.current?.start();
      setPhase('playing');
    }
  }, [extrasEnabled, lastExtraKind, teams, activeTeamIdx, drawWord, turnSeconds]);

  /** Vom Angebot in die Runde — mit oder ohne Herausforderung. */
  const startPlaying = useCallback((seconds = turnSeconds) => {
    drawWord();
    timerRef.current?.reset(seconds);
    setPhase('playing');
    window.setTimeout(() => timerRef.current?.start(), 50);
  }, [drawWord, turnSeconds]);

  const acceptExtra = useCallback(() => {
    void haptics.medium();
    setExtraAccepted(true);
    if (extra?.needsFetch) {
      setFetchLeft(FETCH_SECONDS);
      setPhase('fetch');
      return;
    }
    startPlaying(extra?.halfTime ? Math.round(modeDef.duration / 2) : modeDef.duration);
  }, [extra, modeDef.duration, haptics, startPlaying]);

  const declineExtra = useCallback(() => {
    setExtraAccepted(false);
    startPlaying();
  }, [startPlaying]);

  // Holzeit für das Requisit. Die Rundenuhr steht so lange still.
  useEffect(() => {
    if (!isHost || online?.isConnected === false || phase !== 'fetch') return;
    if (fetchLeft <= 0) {
      startPlaying();
      return;
    }
    const id = window.setTimeout(() => setFetchLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [isHost, online?.isConnected, phase, fetchLeft, startPlaying]);

  const doGuessed = useCallback(() => {
    if (phase !== 'playing' || !word) return;
    void haptics.success();
    setTurnResults((prev) => [...prev, { word, result: 'correct' }]);
    drawWord();
  }, [phase, word, haptics, drawWord]);

  /** Wie viele Uebersprünge noch übrig sind. `Infinity` = unbegrenzt. */
  const skipsLeft = skipLimit === null ? Infinity : Math.max(0, skipLimit - skipsUsed);

  const doSkip = useCallback(() => {
    if (phase !== 'playing' || !word) return;
    // Die Grenze wird HIER geprüft und nicht nur am Knopf: Online kommt das
    // Ueberspringen als Nachricht herein, und eine Oberflaeche, die den Knopf
    // ausgraut, haelt niemanden davon ab, die Nachricht trotzdem zu schicken.
    if (skipLimit !== null && skipsUsed >= skipLimit) return;
    void haptics.light();
    setSkipsUsed((n) => n + 1);
    setTurnResults((prev) => [...prev, { word, result: 'skipped' }]);
    drawWord();
  }, [phase, word, haptics, drawWord, skipLimit, skipsUsed]);

  const turnPoints = useMemo(
    () => scoreTurn(turnResults.filter((r) => r.result === 'correct').length, extraAccepted),
    [turnResults, extraAccepted],
  );

  /** Punkte gutschreiben, Darsteller und Team weiterreichen. */
  const nextTurn = useCallback(() => {
    setTeams((prev) => {
      const copy: [Team, Team] = [{ ...prev[0] }, { ...prev[1] }];
      copy[activeTeamIdx].score += turnPoints;
      return copy;
    });
    setActorIdx((prev) => {
      const copy: [number, number] = [...prev];
      const size = teams[activeTeamIdx].players.length || 1;
      copy[activeTeamIdx] = (copy[activeTeamIdx] + 1) % size;
      return copy;
    });

    const nextIdx: 0 | 1 = activeTeamIdx === 0 ? 1 : 0;
    // Eine Runde ist erst vorbei, wenn BEIDE Teams dran waren.
    if (nextIdx === 0) {
      if (round >= totalRounds) {
        setPhase('gameOver');
        return;
      }
      setRound((r) => r + 1);
    }
    setActiveTeamIdx(nextIdx);
    setPhase('turnStart');
  }, [activeTeamIdx, turnPoints, teams, round, totalRounds]);

  // Host entfernt jemanden mitten im Spiel (Masterplan 6.6): Darsteller geht →
  // Zug beginnt fuer den Naechsten neu; zu kleines Team wird aufgefuellt.
  useRemovedPlayers(online, (ids) => {
    const change = removeFromPantomime({ teams, activeTeamIdx, actorIdx, phase }, ids);
    if (!change.changed) return;
    setTeams(change.state.teams);
    setActorIdx(change.state.actorIdx);
    setActiveTeamIdx(change.state.activeTeamIdx);
    if (change.restartTurn) {
      timerRef.current?.pause();
      setTurnResults([]);
      setSkipsUsed(0);
      setExtra(null);
      setExtraAccepted(false);
      setWord(null);
      setFetchLeft(FETCH_SECONDS);
    }
    if (change.state.phase !== phase) setPhase(change.state.phase as Phase);
  });

  // Zuguhr online erst mit dem gemeinsamen Start und nie waehrend einer Weitergabe.
  useEffect(() => {
    const run = turnClockShouldRun({
      isOnline, isHost, phase, inputOpen: gate.inputOpen, handoverPaused: handover.isPaused, timeLeft: timer.timeLeft,
    });
    if (run === null) return;
    if (run && !timer.isRunning) timer.start();
    else if (!run && timer.isRunning) timer.pause();
  }, [isOnline, isHost, phase, gate.inputOpen, handover.isPaused, timer]);

  // Handys: kurze Haptik beim Phasenband (Design §9.3).
  const shownPhase = gate.shown;
  useEffect(() => {
    if (isOnline && shownPhase !== 'setup') void haptics.light();
  }, [isOnline, shownPhase, haptics]);

  // --- Online --------------------------------------------------------------
  const act = useCallback(
    (type: string, payload: Record<string, unknown>, run: () => void) => {
      if (isOnline && !isHost) {
        online!.broadcast('pantomime-action', { type, ...payload });
        return;
      }
      run();
    },
    [isOnline, isHost, online],
  );

  const applyAction = useCallback(
    (data: Record<string, unknown>) => {
      if (data.type === 'again' && phase === 'gameOver' && teams.some(tm => tm.players.some(p => p.id === data.__senderId))) { replay(); return; }
      if (data.__senderId !== actor?.id) return;
      const allowed: Record<string, string> = { guessed: 'playing', skip: 'playing', accept: 'extra', decline: 'extra', begin: 'turnStart', next: 'turnSummary', ready: 'fetch' };
      if (allowed[String(data.type)] !== phase) return;
      switch (data.type) {
        case 'ready': startPlaying(); break;
        case 'guessed':
          doGuessed();
          break;
        case 'skip':
          doSkip();
          break;
        case 'accept':
          acceptExtra();
          break;
        case 'decline':
          declineExtra();
          break;
        case 'begin':
          beginTurn();
          break;
        case 'next':
          nextTurn();
          break;
        default:
          break;
      }
    },
    [teams, actor, phase, startPlaying, doGuessed, doSkip, acceptExtra, declineExtra, beginTurn, nextTurn],
  );

  useEffect(() => {
    if (!online || !isHost) return;
    return online.onBroadcast('pantomime-action', (d) => applyAction(d));
  }, [online, isHost, applyAction]);

  // The shared clock also restores the correct remaining time after reconnect.
  useEffect(() => {
    if (!online?.isHost) return;
    online.broadcast('pantomime-timer-state', { timeLeft: timer.timeLeft, running: timer.isRunning });
  }, [online, timer.timeLeft, timer.isRunning]);
  useEffect(() => {
    if (!online || online.isHost) return;
    return online.onBroadcast('pantomime-timer-state', data => {
      if (typeof data.timeLeft !== 'number') return;
      timerRef.current?.reset(data.timeLeft);
      if (data.running) timerRef.current?.start();
    });
  }, [online]);

  useEffect(() => {
    if (!online || !isHost) return;
    for (const recipient of online.players) {
      // Eigene 🔁-Gaeste haben kein eigenes Geraet.
      if (recipient.id === online.myPlayerId || guestIds.includes(recipient.id)) continue;
      online.broadcastTo?.(recipient.id, 'pantomime-state', { snapshot: {
        phase, phaseStartsAt, teams, activeTeamIdx, actorIdx, round, totalRounds, mode, categories,
        extrasEnabled, skipLimit, skipsUsed, extra, extraAccepted, fetchLeft,
        deck: [], deckPos: 0,
        turnResults: phase === 'turnSummary' || phase === 'gameOver' ? turnResults : turnResults.map(result => ({ ...result, word: '' })),
        word: recipient.id === actor?.id ? word : null,
      } });
    }
  }, [
    online,
    isHost,
    guestIds,
    phase,
    phaseStartsAt,
    teams,
    activeTeamIdx,
    actorIdx,
    round,
    totalRounds,
    mode,
    categories,
    extrasEnabled,
    skipLimit,
    skipsUsed,
    extra,
    extraAccepted,
    fetchLeft,
    deck,
    deckPos,
    turnResults,
    word,
  ]);

  useEffect(() => {
    if (!online || isHost) return;
    return online.onBroadcast('pantomime-state', (d) => {
      const s = (d as { snapshot?: Record<string, unknown> }).snapshot;
      if (!s) return;
      setPhase(s.phase as Phase);
      setRemotePhaseStartsAt(typeof s.phaseStartsAt === 'number' ? s.phaseStartsAt : null);
      setTeams(s.teams as [Team, Team]);
      setActiveTeamIdx(s.activeTeamIdx as 0 | 1);
      setActorIdx(s.actorIdx as [number, number]);
      setRound(s.round as number);
      setTotalRounds(s.totalRounds as number);
      setMode(s.mode as ModeId);
      setCategories(s.categories as PantomimeCategoryId[]);
      setExtrasEnabled(s.extrasEnabled as boolean);
      setSkipLimit((s.skipLimit as number | null) ?? null);
      setSkipsUsed((s.skipsUsed as number) ?? 0);
      setExtra((s.extra as Extra | null) ?? null);
      setExtraAccepted(s.extraAccepted as boolean);
      setFetchLeft(s.fetchLeft as number);
      setDeck(s.deck as string[]);
      setDeckPos(s.deckPos as number);
      deckPosRef.current = (s.deckPos as number) ?? 0;
      setTurnResults((s.turnResults as CardResult[]) ?? []);
      setWord((s.word as string | null) ?? null);
    });
  }, [online, isHost]);

  // Nicht-Host spiegelt die Uhr über EINEN Boolean (Muster aus OhrwurmGame).
  useEffect(() => {
    if (!isOnline || isHost) return;
    if (phase === 'playing') timerRef.current?.start();
    else timerRef.current?.pause();
  }, [isOnline, isHost, phase]);

  // --- Fernseher -----------------------------------------------------------
  const extraText = useMemo(() => {
    if (!extra) return '';
    if (extra.kind === 'requisit') {
      return t('games.pantomime.extras.requisit', {
        item: t(`games.pantomime.props.${extra.propKey}`),
      });
    }
    return t(`games.pantomime.extras.${extra.key}`);
  }, [extra, t]);

  const tvPayload = useMemo(
    () => ({
      phase,
      round,
      totalRounds,
      teams: teams.map((tm) => ({
        name: tm.name,
        color: tm.color,
        score: tm.score,
        players: tm.players.map((p) => p.name),
      })),
      activeTeamIdx,
      actor: actor?.name ?? '',
      timeLeft: timer.timeLeft,
      totalTime: turnSeconds,
      correctCount: turnResults.filter((r) => r.result === 'correct').length,
      // Fuer die Wertung zwischen den Zuegen — ohne das steht der Fernseher
      // dort leer, waehrend am Tisch die Punkte verkuendet werden.
      turnPoints,
      extraAccepted,
      skipsLeft: Number.isFinite(skipsLeft) ? skipsLeft : null,
      // Die Herausforderung MUSS auf den Fernseher: Nur so sieht die Gruppe,
      // ob der Kochlöffel wirklich benutzt wurde.
      extra: extraAccepted && extra ? { text: extraText, kind: extra.kind } : null,
      fetchLeft: phase === 'fetch' ? fetchLeft : 0,
      // Party-Play: gemeinsamer Phasenstart, volle Identitaet, Weitergabe.
      phaseStartsAt,
      actorId: actor?.id ?? null,
      roster: pantomimeTvRoster(teams, online?.players),
      handover: handover.tv,
      // KEIN `word` — alle schauen auf den Fernseher.
    }),
    [
      phase,
      phaseStartsAt,
      online?.players,
      handover.tv,
      round,
      totalRounds,
      teams,
      activeTeamIdx,
      actor,
      timer.timeLeft,
      turnSeconds,
      turnResults,
      turnPoints,
      extraAccepted,
      skipsLeft,
      extra,
      extraText,
      fetchLeft,
    ],
  );

  useEffect(() => {
    if (!online || !isHost) return;
    online.broadcast('tv-state', { game: 'pantomime', ...tvPayload });
  }, [online, isHost, tvPayload]);

  useTVGameBridge('pantomime', { ...tvPayload,
    partyScoresById: Object.fromEntries(teams.flatMap(team => team.players.map(player => [player.id, team.score]))),
  }, [
    phase,
    round,
    activeTeamIdx,
    // Die Uhr MUSS hier stehen: Ohne sie feuert die Bruecke nur bei
    // Phasenwechseln, und auf dem Fernseher stuende eine eingefrorene Zahl.
    timer.timeLeft,
    turnResults.length,
    turnPoints,
    fetchLeft,
    teams,
    phaseStartsAt,
    handover.tv?.playerId ?? '',
    handover.tv?.progress?.phase ?? '',
  ], isHost);

  // --- Persistenz (offline) ------------------------------------------------
  const restoredRef = useRef(false);
  useEffect(() => {
    if (isOnline || restoredRef.current) return;
    restoredRef.current = true;
    const s = loadSnapshot<Record<string, unknown>>(slot);
    if (s && s.phase && s.phase !== 'setup' && s.phase !== 'gameOver') {
      setTeams(s.teams as [Team, Team]);
      setActiveTeamIdx(s.activeTeamIdx as 0 | 1);
      setActorIdx(s.actorIdx as [number, number]);
      setRound(s.round as number);
      setTotalRounds(s.totalRounds as number);
      setMode(s.mode as ModeId);
      setCategories(s.categories as PantomimeCategoryId[]);
      setExtrasEnabled(s.extrasEnabled as boolean);
      const restoredTurn = recoverPantomimeTurn(s);
      setSkipLimit(restoredTurn.skipLimit);
      setTurnResults(restoredTurn.turnResults);
      setExtraAccepted(restoredTurn.extraAccepted);
      setExtra((s.extra as Extra | null) ?? null);
      setDeck(s.deck as string[]);
      setDeckPos(s.deckPos as number);
      deckPosRef.current = (s.deckPos as number) ?? 0;
      // Mitten im Zug wird NICHT fortgesetzt: Der Darsteller hat den Begriff
      // längst gesehen und die Uhr lief weiter. Der Zug beginnt neu.
      setPhase(restoredTurn.phase);
    }
  }, [slot, isOnline]);

  useEffect(() => {
    if (isOnline) return;
    if (phase === 'setup' || phase === 'gameOver') {
      clearSnapshot(slot);
      return;
    }
    if (!restoredRef.current) return;
    saveSnapshot(slot, {
      phase,
      teams,
      activeTeamIdx,
      actorIdx,
      round,
      totalRounds,
      mode,
      categories,
      extrasEnabled,
      skipLimit,
      deck,
      deckPos,
      turnResults,
      extraAccepted,
      extra,
    });
  }, [
    slot,
    isOnline,
    phase,
    teams,
    activeTeamIdx,
    actorIdx,
    round,
    totalRounds,
    mode,
    categories,
    extrasEnabled,
    skipLimit,
    deck,
    deckPos,
    turnResults,
    extraAccepted,
    extra,
  ]);

  useBackGuard(() => {
    if (phase === 'setup') return false;
    if (confirmExit) {
      setConfirmExit(false);
      return true;
    }
    setConfirmExit(true);
    return true;
  });

  // --- Start ---------------------------------------------------------------
  const handleStart = useCallback(
    (cfg: {
      teamA: TeamPlayer[];
      teamB: TeamPlayer[];
      mode: ModeId;
      categories: PantomimeCategoryId[];
      rounds: number;
      extras: boolean;
      skipLimit: number | null;
    }) => {
      if (!isHost) return;
      const words = shuffle(getPantomimeWords(cfg.categories, drinkingMode.isActivated));
      if (words.length === 0) return;

      // NICHT mehr neu mischen: Die Aufstellung steht in der Einrichtung und
      // ist dort auch zu sehen. Sie hier noch einmal zu wuerfeln hiesse, dass
      // die angezeigte Aufstellung eine Luege war.
      setTeams([
        { name: t('games.pantomime.teamA'), color: PM.teamA, players: cfg.teamA, score: 0 },
        { name: t('games.pantomime.teamB'), color: PM.teamB, players: cfg.teamB, score: 0 },
      ]);
      setMode(cfg.mode);
      setCategories(cfg.categories);
      setTotalRounds(cfg.rounds);
      setExtrasEnabled(cfg.extras);
      setSkipLimit(cfg.skipLimit);
      setSkipsUsed(0);
      setDeck(words);
      setDeckPos(0);
      deckPosRef.current = 0;
      setActiveTeamIdx(0);
      setActorIdx([0, 0]);
      setRound(1);
      setLastExtraKind(undefined);
      restoredRef.current = true;
      setPhase('turnStart');
    },
    [isHost, drinkingMode.isActivated, t],
  );

  function replay() {
    handleStart({ teamA: teams[0].players, teamB: teams[1].players, mode, categories, rounds: totalRounds, extras: extrasEnabled, skipLimit });
  }

  // =========================================================================
  // Gerendert wird die GEZEIGTE Phase (usePhaseGate): online wechseln Host,
  // Handys und TV erst zum gemeinsamen Start.
  const view = gate.shown;
  if (view === 'setup' && online && !isHost) return <OnlineWaiting />;
  // Waehrend das Handy wandert, ist NUR der deckende Weitergabe-Bildschirm im DOM.
  if (handover.overlay) return <>{handover.overlay}</>;
  if (view === 'setup') {
    return (
      <PantomimeSetup
        onStart={handleStart}
        onlinePlayers={online?.players}
        categories={availableCategories}
        contentReady={contentReady}
        adultUnlocked={drinkingMode.isActivated}
      />
    );
  }

  const winner =
    teams[0].score === teams[1].score ? null : teams[0].score > teams[1].score ? teams[0] : teams[1];

  return (
    <GameStage gameId="pantomime" className="pantomime-theater">
      <StageHeader
        title={view === 'gameOver' ? t('games.results.gameOver') : t('games.pantomime.title')}
        subtitle={view === 'playing' || view === 'extra' ? actor?.name : undefined}
        eyebrow={t('games.pantomime.roundOf', { round, total: totalRounds })}
        leading={!hasShellBackButton() ? <button onClick={() => setConfirmExit(true)} className="theater-exit">{t('games.pantomime.leave')}</button> : undefined}
      />
      {view !== 'gameOver' && <div className="theater-teams">
        {teams.map((team, i) => <div key={i} data-active={i === activeTeamIdx}>
          <span>{team.name}</span>
          <strong>{team.score}</strong>
          <small>{team.players.map(p => p.name).join(' / ')}</small>
        </div>)}
      </div>}
      {/*
        Ohne `AnimatePresence`, wie in `TabooGame.tsx`, dem Vorbild dieses
        Spiels: Die Bildschirme ziehen einzeln ein (`initial`/`animate`), gehen
        aber ohne Ausblendung.

        Der Unterschied ist nicht nur Geschmack. Ein Ausblenden laeuft ueber
        `requestAnimationFrame`, und solange es laeuft, haelt
        `AnimatePresence` den alten Bildschirm im Baum. Steht rAF still —
        Browsertab im Hintergrund, App auf dem Handy weggewischt —, endet das
        Ausblenden nie: Der alte Bildschirm bleibt stehen, der neue kommt bei
        `mode="wait"` gar nicht erst. Genau das ist mir beim Durchspielen in
        einem unsichtbaren Tab passiert (0 Bilder/Sekunde), und auf einem
        Handy, das aus der Tasche kommt, ist derselbe Zustand denkbar.

        Ohne Ausblendung haengt der Phasenwechsel an nichts als am Zustand.
      */}
        {/* ---------------------------------------------------------------- */}
        {view === 'turnStart' && (
          <motion.div
            key="turnStart"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="theater-ready relative z-10 px-4 pt-8 text-center"
          >
            <p
              className="inline-block px-4 py-1.5 rounded-full text-sm font-black"
              style={{ background: activeTeam.color, color: PM.bg }}
            >
              {activeTeam.name}
            </p>
            <div className="mt-6">
              <ActivePlayerBanner
                playerName={actor?.name ?? ''}
                playerColor={activeTeam.color}
                subtitle={t('games.pantomime.actorIs')}
              />
            </div>
            <button
              onClick={() => act('begin', {}, beginTurn)}
              className="mt-10 w-full h-14 rounded-2xl font-black text-lg"
              style={{ background: PM.gold, color: PM.bg }}
            >
              {t('games.pantomime.ready')}
            </button>
          </motion.div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* Das Angebot — der Moment, in dem der Kochlöffel ins Spiel kommt.   */}
        {view === 'extra' && extra && (
          <motion.div
            key="extra"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="relative z-10 px-4 pt-8"
          >
            <div
              className="rounded-3xl p-6 text-center border"
              style={{
                background: PM.surface,
                borderColor: 'rgba(251,191,36,0.35)',
                boxShadow: '0 0 40px rgba(251,191,36,0.12)',
              }}
            >
              <Sparkles className="w-8 h-8 mx-auto" style={{ color: PM.gold }} />
              <p
                className="mt-2 text-[11px] font-black uppercase tracking-widest"
                style={{ color: PM.gold }}
              >
                {t('games.pantomime.extraTitle')}
              </p>
              <p className="mt-3 text-xl font-black leading-snug">{extraText}</p>
              <p className="mt-3 text-sm font-bold" style={{ color: PM.good }}>
                {t('games.pantomime.extraDouble')}
              </p>
            </div>

            {iAmActor && (
              <>
                <button
                  onClick={() => act('accept', {}, acceptExtra)}
                  className="mt-5 w-full h-14 rounded-2xl font-black text-lg"
                  style={{ background: PM.gold, color: PM.bg }}
                >
                  {t('games.pantomime.extraAccept')}
                </button>
                <button
                  onClick={() => act('decline', {}, declineExtra)}
                  className="mt-2 w-full h-12 rounded-2xl font-bold"
                  style={{ background: PM.surface, color: PM.dim }}
                >
                  {t('games.pantomime.extraDecline')}
                </button>
              </>
            )}
          </motion.div>
        )}

        {/* ---------------------------------------------------------------- */}
        {view === 'fetch' && extra && (
          <motion.div
            key="fetch"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative z-10 px-4 pt-16 text-center"
          >
            <p className="text-sm" style={{ color: PM.dim }}>
              {t('games.pantomime.fetchTitle')}
            </p>
            <p className="mt-2 text-3xl font-black" style={{ color: PM.gold }}>
              {t(`games.pantomime.props.${extra.propKey}`)}
            </p>
            <motion.p
              key={fetchLeft}
              initial={{ scale: 1.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="mt-10 text-7xl font-black tabular-nums"
            >
              {fetchLeft}
            </motion.p>
            {iAmActor && (
              <button
                disabled={!iAmActor} onClick={() => act('ready', {}, () => startPlaying())}
                className="mt-10 w-full h-12 rounded-2xl font-bold"
                style={{ background: PM.surface, color: PM.text }}
              >
                {t('games.pantomime.fetchGo')}
              </button>
            )}
          </motion.div>
        )}

        {/* ---------------------------------------------------------------- */}
        {view === 'playing' && (
          <motion.div
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative z-10 px-4"
          >
            {/* Uhr */}
            <div className="flex items-center justify-center gap-2">
              <Clock
                className="w-4 h-4"
                style={{ color: timer.timeLeft <= 10 ? PM.bad : PM.dim }}
              />
              <span
                className="text-2xl font-black tabular-nums"
                style={{ color: timer.timeLeft <= 10 ? PM.bad : PM.text }}
              >
                {timer.timeLeft}
              </span>
            </div>
            <div
              className="mt-2 h-1.5 rounded-full overflow-hidden"
              style={{ background: PM.surface }}
            >
              <div
                className="h-full transition-[width] duration-1000 ease-linear"
                style={{
                  width: `${(timer.timeLeft / turnSeconds) * 100}%`,
                  background: timer.timeLeft <= 10 ? PM.bad : activeTeam.color,
                }}
              />
            </div>

            {/* Angenommene Herausforderung bleibt sichtbar — sonst vergisst sie
                im Eifer jeder, und die doppelten Punkte wären geschenkt. */}
            {extraAccepted && extra && (
              <p
                className="mt-3 rounded-2xl px-4 py-2 text-center text-sm font-bold"
                style={{ background: 'rgba(251,191,36,0.12)', color: PM.gold }}
              >
                <Sparkles className="w-4 h-4 inline mr-1.5" />
                {extraText}
              </p>
            )}

            {iAmActor ? (
              <>
                {/* Der Begriff — nur auf diesem Gerät. */}
                <motion.div
                  key={word ?? 'none'}
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  className="theater-cue mt-6 text-center"
                  style={{ background: PM.elevated }}
                >
                  <p className="text-3xl font-black leading-tight">{word}</p>
                </motion.div>

                <div className="theater-actions mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => act('guessed', {}, doGuessed)}
                    className="h-16 rounded-2xl font-black text-lg flex items-center justify-center gap-2"
                    style={{ background: PM.good, color: PM.bg }}
                  >
                    <Check className="w-6 h-6" /> {t('games.pantomime.guessed')}
                  </button>
                  <button
                    onClick={() => act('skip', {}, doSkip)}
                    disabled={skipsLeft <= 0}
                    className="h-12 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-40"
                    style={{ background: PM.surface, color: PM.dim }}
                  >
                    <SkipForward className="w-4 h-4" /> {t('games.pantomime.skip')}
                    {/* Die Restzahl gehoert AUF den Knopf: Wer sie erst merkt,
                        wenn nichts mehr geht, hat sie verschwendet. */}
                    {skipLimit !== null && (
                      <span style={{ color: skipsLeft > 0 ? PM.gold : PM.bad }}>
                        ·{' '}
                        {skipsLeft > 0
                          ? t('games.pantomime.skipsLeft', { count: skipsLeft })
                          : t('games.pantomime.skipsNone')}
                      </span>
                    )}
                  </button>
                </div>
              </>
            ) : (
              // Alle anderen Geräte: bloß nicht der Begriff.
              // Design §9 „Warten“: ruhige Buehne in der Teamfarbe statt leerer Karte.
              <div
                className="theater-audience mt-6 text-center"
                data-testid="pantomime-audience"
                style={{
                  background: `radial-gradient(circle at 50% 0%, ${activeTeam.color}2e 0%, transparent 65%), ${PM.elevated}`,
                  boxShadow: playerGlow(activeTeam.color, 'soft'),
                }}
              >
                <Drama className="w-10 h-10 mx-auto" style={{ color: activeTeam.color }} />
                <p className="mt-3 text-xl font-black">
                  {t('games.pantomime.watching', { name: actor?.name ?? '' })}
                </p>
                <p className="mt-2 text-sm" style={{ color: PM.dim }}>
                  {t('games.pantomime.wordsSoFar', {
                    count: turnResults.filter((r) => r.result === 'correct').length,
                  })}
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* ---------------------------------------------------------------- */}
        {view === 'turnSummary' && (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 px-4 pt-6 pb-10"
          >
            <p className="text-center text-sm" style={{ color: PM.dim }}>
              {t('games.pantomime.summaryTitle', { name: actor?.name ?? '' })}
            </p>
            <p className="mt-1 text-center text-5xl font-black" style={{ color: activeTeam.color }}>
              +{turnPoints}
            </p>
            {extraAccepted && (
              <p className="mt-1 text-center text-sm font-bold" style={{ color: PM.gold }}>
                {t('games.pantomime.summaryDoubled')}
              </p>
            )}

            <div className="mt-5 rounded-3xl p-2" style={{ background: PM.surface }}>
              {turnResults.length === 0 && (
                <p className="px-3 py-3 text-center text-sm" style={{ color: PM.dim }}>
                  {t('games.pantomime.summaryEmpty')}
                </p>
              )}
              {turnResults.map((r, i) => (
                <div key={`${r.word}-${i}`} className="flex items-center gap-2 px-3 py-2">
                  {r.result === 'correct' ? (
                    <Check className="w-4 h-4 shrink-0" style={{ color: PM.good }} />
                  ) : (
                    <SkipForward className="w-4 h-4 shrink-0" style={{ color: PM.dim }} />
                  )}
                  <span
                    className="text-sm font-bold"
                    style={{ color: r.result === 'correct' ? PM.text : PM.dim }}
                  >
                    {r.word}
                  </span>
                </div>
              ))}
            </div>

            {(!isOnline || isHost) && (
              <button
                onClick={() => act('next', {}, nextTurn)}
                className="mt-5 w-full h-14 rounded-2xl font-black flex items-center justify-center gap-2"
                style={{ background: PM.gold, color: PM.bg }}
              >
                {round >= totalRounds && activeTeamIdx === 1
                  ? t('games.pantomime.finish')
                  : t('games.pantomime.next')}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </motion.div>
        )}

        {/* ---------------------------------------------------------------- */}
        {view === 'gameOver' && (
          <motion.div
            key="over"
            data-testid="pantomime-result"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 px-4 pt-10 text-center"
          >
            <Trophy className="w-12 h-12 mx-auto" style={{ color: PM.gold }} />
            <p className="mt-3 text-2xl font-black">
              {winner
                ? t('games.pantomime.winner', { team: winner.name })
                : t('games.pantomime.draw')}
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3">
              {teams.map((tm) => (
                <div key={tm.name} className="rounded-3xl p-5" style={{ background: PM.surface }}>
                  <p className="text-sm font-black" style={{ color: tm.color }}>
                    {tm.name}
                  </p>
                  <p className="mt-1 text-4xl font-black tabular-nums">{tm.score}</p>
                  <p className="mt-2 text-[11px] leading-snug" style={{ color: PM.dim }}>
                    {tm.players.map((p) => p.name).join(' · ')}
                  </p>
                </div>
              ))}
            </div>

            <button
              onClick={() => act('again', {}, () => { clearSnapshot(slot); replay(); })}
              className="mt-8 w-full h-14 rounded-2xl font-black"
              style={{ background: PM.gold, color: PM.bg }}
            >
              {t('games.pantomime.playAgain')}
            </button>
            {!hasShellBackButton() && (
              <button
                onClick={() => {
                  clearSnapshot(slot);
                  navigate('/games');
                }}
                className="mt-2 w-full h-12 rounded-2xl font-bold"
                style={{ background: PM.surface, color: PM.dim }}
              >
                {t('games.pantomime.backToGames')}
              </button>
            )}
          </motion.div>
        )}

      {/* Einblend-Takt (Design §9): Eingabe erst ab 1200 ms nach dem gemeinsamen Wechsel. */}
      {!gate.inputOpen && <div data-testid="phase-input-gate" aria-hidden className="fixed inset-0 z-[80]" />}

      {/* Verlassen bestätigen */}
      <AnimatePresence>
        {confirmExit && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: 'rgba(0,0,0,0.7)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="w-full max-w-sm rounded-3xl p-6" style={{ background: PM.elevated }}>
              <p className="text-lg font-black">{t('games.pantomime.leaveTitle')}</p>
              <p className="mt-2 text-sm" style={{ color: PM.dim }}>
                {t('games.pantomime.leaveBody')}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setConfirmExit(false)}
                  className="h-12 rounded-2xl font-black"
                  style={{ background: PM.surface, color: PM.text }}
                >
                  {t('games.pantomime.leaveStay')}
                </button>
                <button
                  onClick={() => {
                    clearSnapshot(slot);
                    navigate('/games');
                  }}
                  className="h-12 rounded-2xl font-black"
                  style={{ background: PM.bad, color: PM.bg }}
                >
                  {t('games.pantomime.leaveGo')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameStage>
  );
}

// ===========================================================================
// Einrichtung
// ===========================================================================

function PantomimeSetup({
  onStart,
  onlinePlayers,
  categories,
  contentReady,
  adultUnlocked,
}: {
  onStart: (cfg: {
    teamA: TeamPlayer[];
    teamB: TeamPlayer[];
    mode: ModeId;
    categories: PantomimeCategoryId[];
    rounds: number;
    extras: boolean;
    skipLimit: number | null;
  }) => void;
  onlinePlayers?: { id: string; name: string }[];
  categories: PantomimeCategory[];
  contentReady: boolean;
  adultUnlocked: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  /**
   * Party-Besetzung uebernehmen. Dieser eigene Setup-Bildschirm kannte bisher
   * nur den Online-Raum — eine laufende Party begann hier mit Platzhaltern
   * statt mit ihren echten Gaesten.
   */
  const partyRoster = useInitialRoster({ onlinePlayers, min: 4 });

  const [list, setList] = useState<PlayerSetupPlayer[]>(
    onlinePlayers?.length
      ? onlinePlayers.map((p) => ({ id: p.id, name: p.name, readOnly: true }))
      : partyRoster?.map((p) => ({ id: p.id, name: p.name }))
        ?? [
          { id: 'p1', name: '' },
          { id: 'p2', name: '' },
          { id: 'p3', name: '' },
          { id: 'p4', name: '' },
        ],
  );
  const [mode, setMode] = useState<ModeId>('klassisch');
  const [cats, setCats] = useState<PantomimeCategoryId[]>([]);
  const [rounds, setRounds] = useState(5);
  const [extras, setExtras] = useState(true);
  const [skipLimit, setSkipLimit] = useState<number | null>(3);
  /** Wer in welchem Team steht. Sichtbar, bevor gestartet wird. */
  const [teamOf, setTeamOf] = useState<TeamMap>({});

  const named: TeamPlayer[] = list.map((p, i) => ({
    id: p.id,
    name: p.name.trim() || t('games.pantomime.playerN', { n: i + 1 }),
  }));

  /*
    Die Aufstellung an die Spielerliste anpassen, ohne sie neu zu wuerfeln.
    Wer schon in einem Team steht, bleibt dort — sonst sortierte sich die
    Aufstellung bei jedem getippten Buchstaben neu.
  */
  useEffect(() => {
    const ids = list.map((p) => p.id);
    setTeamOf((prev) => {
      const next = assignTeams(ids, prev);
      const same =
        Object.keys(next).length === Object.keys(prev).length &&
        ids.every((id) => next[id] === prev[id]);
      return same ? prev : next;
    });
  }, [list]);

  const [idsA, idsB] = splitByTeam(
    named.map((p) => p.id),
    teamOf,
  );
  const byId = (id: string) => named.find((p) => p.id === id);
  const teamAPlayers = idsA.map(byId).filter(Boolean) as TeamPlayer[];
  const teamBPlayers = idsB.map(byId).filter(Boolean) as TeamPlayer[];
  const [sizeA, sizeB] = teamSizes(teamOf);

  const available = useMemo(() => {
    const chosen = cats.length > 0 ? categories.filter((c) => cats.includes(c.id)) : categories;
    return chosen.reduce((sum, c) => sum + c.words.length, 0);
  }, [categories, cats]);

  // Vier Leute sind das Minimum für zwei Teams, in denen jemand rät.
  // Zwei je Team ist das Minimum: einer stellt dar, mindestens einer raet.
  const canStart = contentReady && available > 0 && canPlay(teamOf);

  return (
    <GameStage gameId="pantomime"
      className="pantomime-theater theater-setup relative min-h-[100dvh] overflow-hidden"
      style={{ background: PM.bg, color: PM.text }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 15% 4%, rgba(244,114,182,0.17), transparent 34%), radial-gradient(circle at 88% 13%, rgba(34,211,238,0.14), transparent 31%), radial-gradient(ellipse at 50% 42%, rgba(251,191,36,0.10), transparent 42%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-0 h-[560px] w-[360px] -translate-x-1/2 opacity-35 blur-2xl"
        style={{
          clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)',
          background: 'linear-gradient(180deg, rgba(251,191,36,0.6), transparent 88%)',
        }}
      />
      <main className="relative z-10 mx-auto max-w-3xl px-5 pb-20 pt-14">
        <GameSetupBackLink
          onClick={() => navigate('/games')}
          className="mb-5"
          style={{ color: PM.dim }}
        >
          ← {t('games.pantomime.backToGames')}
        </GameSetupBackLink>

        <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.045] px-5 py-7 shadow-[0_24px_70px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:px-7">
          <img src="/images/games/pantomime-hero-gpt-v2.webp" alt="" className="pantomime-hero" width={1200} height={675} />
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-14 h-48 w-48 rounded-full blur-3xl"
            style={{ background: 'rgba(251,191,36,0.15)' }}
          />
          <p className="relative text-[10px] font-black uppercase tracking-[0.28em]" style={{ color: PM.gold }}>
            {t('games.pantomime.categoriesLabel')}
          </p>
          <h1 className="relative mt-2 flex items-center gap-3 text-3xl font-black sm:text-4xl">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/15"
              style={{ background: 'linear-gradient(145deg, rgba(251,191,36,0.24), rgba(244,114,182,0.15))' }}
            >
              <Drama className="h-7 w-7" style={{ color: PM.gold }} />
            </span>
            {t('games.pantomime.title')}
          </h1>
          <p className="relative mt-3 max-w-xl text-sm leading-relaxed" style={{ color: PM.dim }}>
            {t('games.pantomime.tagline')}
          </p>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-white/75">
              {t(`gameModes.pantomime.${mode}.name`)} · {MODES.find((m) => m.id === mode)?.duration}s
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-white/75">
              {rounds} {t('games.pantomime.rounds')}
            </span>
          </div>
        </section>

        <div className="mt-6">
          <PlayerSetup locked={!!onlinePlayers}
            players={list}
            onAdd={() => setList((p) => [...p, { id: `p${Date.now()}`, name: '' }])}
            onRemove={(id) => setList((p) => p.filter((x) => x.id !== id))}
            onRename={(id, name) => setList((p) => p.map((x) => (x.id === id ? { ...x, name } : x)))}
            min={4}
            max={16}
            accent={PM.gold}
            label={t('games.pantomime.playersLabel')}
            hint={
              <span className="text-[11px]" style={{ color: PM.dim }}>
                {t('games.pantomime.teamsHint')}
              </span>
            }
            appendImport onImportNames={(names) =>
              setList((prev) => {
                const room = Math.max(0, 16 - prev.length) + prev.filter(player => !player.readOnly && !player.name.trim()).length;
                const fresh = names.slice(0, room).map((n, i) => ({
                  id: `ev${Date.now()}-${i}`,
                  name: n,
                }));
                const filled = prev.slice();
                let take = 0;
                for (let i = 0; i < filled.length && take < fresh.length; i++) {
                  if (!filled[i].name.trim() && !filled[i].readOnly) {
                    filled[i] = { ...filled[i], name: fresh[take].name };
                    take++;
                  }
                }
                return [...filled, ...fresh.slice(take)].slice(0, 16);
              })
            }
          />
        </div>

        {/*
          Die Aufstellung. Ohne sie gibt man vier Namen ein und weiß nicht, wer
          mit wem spielt — die Teams entstanden bisher unsichtbar erst beim
          Start.
        */}
        <div className="mt-7 flex items-center justify-between">
          <p className="text-xs font-black uppercase tracking-wide" style={{ color: PM.dim }}>
            {t('games.pantomime.teamsTitle')}
          </p>
          <button
            onClick={() => setTeamOf((previous) => shuffleTeams(list.map((p) => p.id), Math.random, previous))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold"
            style={{ background: PM.surface, color: PM.text }}
          >
            <Shuffle className="w-3.5 h-3.5" /> {t('games.pantomime.reshuffle')}
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          {(
            [
              {
                players: teamAPlayers,
                color: PM.teamA,
                name: t('games.pantomime.teamA'),
                size: sizeA,
              },
              {
                players: teamBPlayers,
                color: PM.teamB,
                name: t('games.pantomime.teamB'),
                size: sizeB,
              },
            ] as const
          ).map((tm) => (
            <div key={tm.name} className="rounded-2xl p-3" style={{ background: PM.surface }}>
              <p className="text-xs font-black" style={{ color: tm.color }}>
                {tm.name}
              </p>
              <div className="mt-2 flex flex-col gap-1">
                {tm.players.length === 0 && (
                  <span className="text-[11px]" style={{ color: PM.dim }}>
                    —
                  </span>
                )}
                {tm.players.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => setTeamOf((prev) => flipTeam(prev, pl.id))}
                    className="text-left text-sm font-bold px-2 py-1.5 rounded-lg truncate"
                    style={{ background: PM.elevated, color: PM.text }}
                  >
                    {pl.name}
                  </button>
                ))}
              </div>
              {/* Zwei je Team sind Pflicht — einer stellt dar, einer rät. */}
              {tm.size < 2 && (
                <p className="mt-2 text-[10px] font-bold" style={{ color: PM.bad }}>
                  {t('games.pantomime.needTwoPerTeam')}
                </p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[11px]" style={{ color: PM.dim }}>
          {t('games.pantomime.tapToSwap')}
        </p>

        {/* Herausforderungen */}
        <p
          className="mt-7 mb-2 text-xs font-black uppercase tracking-wide"
          style={{ color: PM.dim }}
        >
          {t('games.pantomime.extrasLabel')}
        </p>
        <button
          onClick={() => setExtras((v) => !v)}
          aria-pressed={extras}
          className="w-full p-4 rounded-2xl text-left flex items-center gap-3"
          style={{ background: extras ? 'rgba(251,191,36,0.14)' : PM.surface }}
        >
          <Sparkles className="w-5 h-5 shrink-0" style={{ color: extras ? PM.gold : PM.dim }} />
          <span className="flex-1">
            <span className="block text-sm font-black">
              {extras ? t('games.pantomime.extrasOn') : t('games.pantomime.extrasOff')}
            </span>
            <span className="block text-[11px]" style={{ color: PM.dim }}>
              {t('games.pantomime.extrasDesc')}
            </span>
          </span>
        </button>

        {/* Bedenkzeit */}
        <p
          className="mt-7 mb-2 text-xs font-black uppercase tracking-wide"
          style={{ color: PM.dim }}
        >
          {t('games.pantomime.mode')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className="p-3 rounded-2xl text-left"
              style={{
                background: mode === m.id ? PM.gold : PM.surface,
                color: mode === m.id ? PM.bg : PM.text,
              }}
            >
              <span className="block text-sm font-black">
                {t(`gameModes.pantomime.${m.id}.name`)}
              </span>
              <span className="block text-[11px] opacity-80">
                {t(`gameModes.pantomime.${m.id}.desc`)}
              </span>
            </button>
          ))}
        </div>

        {/* Wie oft darf übersprungen werden? */}
        <p
          className="mt-7 mb-2 text-xs font-black uppercase tracking-wide"
          style={{ color: PM.dim }}
        >
          {t('games.pantomime.skipsLabel')}
        </p>
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, null].map((n) => (
            <button
              key={String(n)}
              onClick={() => setSkipLimit(n)}
              aria-pressed={skipLimit === n}
              className="h-11 rounded-2xl text-sm font-black"
              style={{
                background: skipLimit === n ? PM.gold : PM.surface,
                color: skipLimit === n ? PM.bg : PM.text,
              }}
            >
              {n === null ? t('games.pantomime.skipsUnlimited') : n}
            </button>
          ))}
        </div>

        {/* Themenbuehne: GPT-Image liefert die Szene, native UI alle Texte. */}
        <section className="mt-8 rounded-[30px] border border-white/10 bg-white/[0.035] p-4 shadow-[0_22px_62px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-5">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: PM.gold }}>
                {t('games.pantomime.categoriesLabel')}
              </p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: PM.dim }}>
                {contentReady
                  ? t('games.pantomime.available', { count: available })
                  : t('games.pantomime.loading')}
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[10px] font-black text-white/70">
              {cats.length === 0 ? 1 : cats.length}
            </span>
          </div>

          <PremiumImageChoiceCard
            title={t('games.pantomime.mix')}
            image={PANTOMIME_MIX_ASSET}
            selected={cats.length === 0}
            onClick={() => setCats([])}
            accent={PM.gold}
            layout="wide"
            priority
            className="mb-3"
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {categories.map((c) => {
              const on = cats.includes(c.id);
              return (
                <PremiumImageChoiceCard
                  key={c.id}
                  title={c.name}
                  image={PANTOMIME_THEME_ASSETS[c.id]}
                  selected={on}
                  onClick={() =>
                    setCats((prev) => (on ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                  }
                  badge={c.emoji}
                  accent={c.adult ? PM.bad : PM.teamB}
                />
              );
            })}
          </div>

          {/* Kein Hinweis auf die 18+-Kategorie, solange sie nicht freigeschaltet
              ist — ein „hier fehlt etwas" waere selbst schon der Hinweis. */}
          {adultUnlocked && (
            <p className="mt-3 text-[11px] font-semibold" style={{ color: PM.bad }}>
              {t('games.pantomime.adultHint')}
            </p>
          )}
        </section>

        {/* Runden */}
        <p
          className="mt-7 mb-2 text-xs font-black uppercase tracking-wide"
          style={{ color: PM.dim }}
        >
          {t('games.pantomime.rounds')}: {rounds}
        </p>
        <input
          type="range"
          min={2}
          max={10}
          step={1}
          value={rounds}
          onChange={(e) => setRounds(Number(e.target.value))}
          className="w-full"
          style={{ accentColor: PM.gold }}
        />

        <button
          disabled={!canStart}
          onClick={() =>
            onStart({
              teamA: teamAPlayers,
              teamB: teamBPlayers,
              mode,
              categories: cats,
              rounds,
              extras,
              skipLimit,
            })
          }
          className="mt-8 w-full h-14 rounded-2xl font-black disabled:opacity-40"
          style={{ background: PM.gold, color: PM.bg }}
        >
          {t('games.pantomime.start')}
        </button>
        {!canStart && !canPlay(teamOf) && (
          <p className="mt-2 text-center text-[11px]" style={{ color: PM.dim }}>
            {t('games.pantomime.needTwoPerTeam')}
          </p>
        )}
      </main>
    </GameStage>
  );
}
