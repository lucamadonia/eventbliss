import { useEventCallback } from "@/hooks/useEventCallback";
import { takeReplay } from '../party/party-replay';
import { personalResult } from '../social/result';
import { validBallot } from './vote-rules';
import { GameStage } from '../ui/GameStage';
import OnlineWaiting from '../multiplayer/OnlineWaiting';
import { useTranslation } from "react-i18next";
import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGameEnd } from '../social/useGameEnd';
import { discussionSeconds, duelResult, timedDuel } from './duel-modes';
import { useGameTimer } from '../engine/TimerSystem';
import { getTHISORTHAT_PAIRS, type ThisOrThatPair } from './thisorthat-content';
import { localSeats, type OnlineGameProps } from '../multiplayer/OnlineGameTypes';
import { useSeatHandover } from '../multiplayer/useGuestHandover';
import { ballotComplete, dropVoters, hideSidesWhileVoting, nextLocalVoter, speedExpiry } from './guest-ballot';
import { acceptInput, deadline } from '../party/scene-schedule';
import { serverClock } from '../party/scene-clock';
import { useSyncedPhase } from '../multiplayer/useSyncedPhase';
import { useTVGameBridge } from "@/hooks/useTVGameBridge";
import { useHaptics } from "@/hooks/useHaptics";
import { useConfirmExit } from "@/games/ui/useConfirmExitState";
import { ConfirmExitDialog } from "@/games/ui/useConfirmExit";
import { useBackGuard } from '@/lib/back-guard';
import { hasShellBackButton } from '@/games/ui/shell-back';
import { PLAYER_COLORS } from "./player-colors";
import { ThisOrThatSetup } from "./ThisOrThatSetup";
import { TotDebate, TotGameOver, TotReveal, TotVoting } from './ThisOrThatPanels';

type Phase = 'setup' | 'voting' | 'reveal' | 'debate' | 'gameOver';

interface Player {
  id: string; name: string; color: string; avatar: string; score: number;
}

interface RoundVote {
  pair: ThisOrThatPair;
  votes: Record<string, 'A' | 'B'>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

let previousDeck: { room: string; mode: string; settings: { timer: number; rounds: number }; seen: Set<ThisOrThatPair> } | undefined;

export default function ThisOrThatGame({ online }: { online?: OnlineGameProps } = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const exitGuard = useConfirmExit(() => navigate('/games'));

  const [phase, setPhase] = useState<Phase>('setup');

  // Der native Zurück-Knopf (FloatingBackButton / Android-Hardware-Taste)
  // liegt über dem Pfeil im Spiel und läuft nicht über dessen onClick.
  // Ohne Eintrag im Back-Guard-Stapel navigiert er mitten in der Runde weg und
  // die Partie ist futsch. Delegiert bewusst an denselben `exitGuard` wie der
  // Pfeil, damit es genau EINEN Bestätigungsdialog gibt.
  useBackGuard(() => {
    if (phase === 'setup' || phase === 'gameOver') return false;
    if (exitGuard.open) { exitGuard.cancel(); return true; }
    exitGuard.request();
    return true;
  });
  const [players, setPlayers] = useState<Player[]>([]);
  const [mode, setMode] = useState('classic');
  const [speedTimer, setSpeedTimer] = useState(5);
  const [totalRounds, setTotalRounds] = useState(15);
  const { recordEnd, newAchievements, clearAchievements } = useGameEnd();
  const gameRecordedRef = useRef(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [matchId, setMatchId] = useState<string>(() => crypto.randomUUID());
  const voteTurn = `${matchId}:${currentRound}`;

  const [deck, setDeck] = useState(() => {
    const shuffled = shuffle(getTHISORTHAT_PAIRS());
    const last = previousDeck;
    if (!online?.isHost || !last || last.room !== online.roomCode) return shuffled;
    return shuffled.sort((a,b) => Number(last.seen.has(a)) - Number(last.seen.has(b)));
  });
  const [deckPos, setDeckPos] = useState(0);
  const [currentPair, setCurrentPair] = useState<ThisOrThatPair | null>(null);
  const [voterIdx, setVoterIdx] = useState(0);
  const [roundVotes, setRoundVotes] = useState<Record<string, 'A' | 'B'>>({});
  const [sending, setSending] = useState<{ turn: string; choice: 'A' | 'B' } | null>(null);
  const pending = sending?.turn === voteTurn && phase === 'voting' && online && !roundVotes[online.myPlayerId]
    ? sending.choice : undefined;
  useEffect(() => {
    if (!pending) return;
    // Allow a retry if the host never acknowledges the ballot. The host deduplicates by seat.
    const retry = setTimeout(() => setSending(null), 2400);
    return () => clearTimeout(retry);
  }, [pending, voteTurn]);
  const [history, setHistory] = useState<RoundVote[]>([]);

  // TV only needs participation until the votes are revealed.
  // 🔁 guests on this phone vote after the own seat, each on a fresh ballot after a handover.
  const localVoter = online ? nextLocalVoter(localSeats(online), players, roundVotes) : null;
  const handover = useSeatHandover(online, phase === 'voting' ? localVoter : null);
  // Seats sharing the host phone vote one after another: sides stay hidden until the reveal.
  const hideSides = hideSidesWhileVoting(phase);
  const showTotals = !hideSides || phase === 'debate';
  const tvVotersA = hideSides ? [] : players.filter((p) => roundVotes[p.id] === 'A');
  const tvVotersB = hideSides ? [] : players.filter((p) => roundVotes[p.id] === 'B');
  const voteStats = useMemo(() => duelResult(roundVotes), [roundVotes]);
  const mapVoter = (p: typeof players[number]) => ({ id: p.id, name: p.name, color: p.color, avatar: (p as { avatar?: string }).avatar ?? '' });
  const { phaseStartsAt, view, blocker, receive: receivePhaseStart } = useSyncedPhase(online, phase, [phase, currentRound], 160);
  useTVGameBridge('thisorthat', {
    phase,
    round: currentRound,
    totalRounds,
    category: currentPair?.category ?? '',
    optionA: currentPair?.optionA ?? '',
    optionB: currentPair?.optionB ?? '',
    votesA: showTotals ? voteStats.aCount : 0,
    votesB: showTotals ? voteStats.bCount : 0,
    percentA: showTotals ? voteStats.aPct : 50,
    percentB: showTotals ? voteStats.bPct : 50,
    votersA: tvVotersA.map(mapVoter),
    votersB: tvVotersB.map(mapVoter),
    players,
    handover: handover.tv, phaseStartsAt, votedIds: players.filter(p => roundVotes[p.id]).map(p => p.id), // who voted, never which side
  }, [phase, currentRound, roundVotes, players, currentPair, JSON.stringify(handover.tv), phaseStartsAt], !online || online.isHost);

  const clocksRun = online?.isConnected !== false && !handover.isPaused;
  const handleDebateExpire = useCallback(() => {
    if (phase === 'debate' && (!online || online.isHost)) setPhase('reveal');
  }, [online, phase]);
  const debateTimer = useGameTimer(discussionSeconds, handleDebateExpire, clocksRun);
  const debateTimerRef = useRef(debateTimer);
  debateTimerRef.current = debateTimer;

  // speedTimerHook must be declared before handleSpeedExpire uses it
  const speedTimerRef = useRef<ReturnType<typeof useGameTimer> | null>(null);

  const handleSpeedExpire = useCallback(() => {
    if (online && !online.isHost) return;
    if (online?.isHost) {
      // Queued guests on this phone keep their ballot; each gets a full timer after the handover.
      const queued = localSeats(online).filter(id => id !== localVoter);
      // Functional update keeps a ballot that arrived in the same tick; the reveal follows in the effect below.
      setRoundVotes(prev => speedExpiry(players, prev, queued, () => Math.random() > 0.5 ? 'A' : 'B').votes);
      return;
    }
    // auto-pick random if not voted in time
    setRoundVotes((prev) => {
      const p = players[voterIdx];
      if (p && !prev[p.id]) return { ...prev, [p.id]: Math.random() > 0.5 ? 'A' : 'B' };
      return prev;
    });
    if (voterIdx + 1 >= players.length) {
      setPhase('reveal');
    } else {
      setVoterIdx((v) => v + 1);
      speedTimerRef.current?.reset(speedTimer);
      speedTimerRef.current?.start();
    }
  }, [online, voterIdx, players, speedTimer, localVoter]);

  const speedTimerHook = useGameTimer(speedTimer, handleSpeedExpire, clocksRun);
  speedTimerRef.current = speedTimerHook;

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  const handleStart = (
    mapped: { id: string; name: string; color: string; avatar: string }[],
    selectedMode: string,
    settings: { timer: number; rounds: number },
  ) => {
    if (online?.isHost) previousDeck = { room: online.roomCode, mode: selectedMode, settings, seen: new Set(deck.slice(0, settings.rounds)) };
    setMatchId(crypto.randomUUID());
    const p = mapped.map((m, i) => ({ ...m, color: PLAYER_COLORS[i % PLAYER_COLORS.length], score: 0 }));
    setPlayers(p);
    setMode(selectedMode);
    setSpeedTimer(settings.timer);
    setTotalRounds(settings.rounds);
    setCurrentRound(1);
    setDeckPos(0);
    setHistory([]);
    startRound(0, p, selectedMode, settings.timer);
  };

  const startRound = (pos: number, pls?: Player[], roundMode = mode, roundSeconds = speedTimer, roundDeck = deck) => {
    const pair = roundDeck[pos % roundDeck.length];
    setCurrentPair(pair);
    setRoundVotes({});
    setVoterIdx(0);
    setPhase('voting');
    if (timedDuel(roundMode)) {
      speedTimerHook.reset(roundSeconds);
      speedTimerHook.start();
    }
  };

  // ---------------------------------------------------------------------------
  // Voting
  // ---------------------------------------------------------------------------

  const castVote = (choice: 'A' | 'B') => {
    if (blocker || phase !== 'voting' || pending || online?.isConnected === false) return;
    // Online mode: everyone votes simultaneously on their own device
    if (online) {
      const myId = localVoter ?? online.myPlayerId;
      if (!myId || roundVotes[myId]) return; // already voted
      if (online.isHost) {
        applyVoteLocally(myId, choice);
      } else {
        // A spinner covers transit. Only a host snapshot earns the check mark.
        setSending({ turn: voteTurn, choice });
        online.broadcast('player-action', { type: 'vote', playerId: myId, choice, turn: voteTurn });
      }
      return;
    }

    // Offline pass-and-play (unchanged)
    const voter = players[voterIdx];
    if (!voter) return;
    const newVotes = { ...roundVotes, [voter.id]: choice };
    setRoundVotes(newVotes);

    if (voterIdx + 1 >= players.length) {
      if (timedDuel(mode)) speedTimerHook.pause();
      if (mode === 'debatte') {
        debateTimer.reset(discussionSeconds);
        debateTimer.start();
        setPhase('debate');
      } else {
        setPhase('reveal');
      }
    } else {
      setVoterIdx((v) => v + 1);
      if (timedDuel(mode)) {
        speedTimerHook.reset(speedTimer);
        speedTimerHook.start();
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Next round
  // ---------------------------------------------------------------------------

  const nextRound = () => {
    if (online && !online.isHost) return;
    if (currentPair) {
      setHistory((h) => [...h, { pair: currentPair, votes: { ...roundVotes } }]);
    }
    // Award points: majority gets 1 point per voter in majority
    const majority = voteStats.aCount === voteStats.bCount ? null : voteStats.aCount > voteStats.bCount ? 'A' : 'B';
    setPlayers((prev) => prev.map((p) => ({
      ...p,
      score: p.score + (roundVotes[p.id] === majority ? 1 : 0),
    })));

    if (currentRound >= totalRounds) {
      setPhase('gameOver');
      return;
    }
    const nextPos = deckPos + 1;
    setDeckPos(nextPos);
    setCurrentRound((r) => r + 1);
    startRound(nextPos);
  };

  const endDebate = () => {
    if (online && !online.isHost) return;
    debateTimer.pause();
    handleDebateExpire();
  };

  useEffect(() => {
    if (phase === 'gameOver' && !gameRecordedRef.current) {
      gameRecordedRef.current = true;
      const result = personalResult(players, online?.myPlayerId);
      recordEnd('this-or-that', result.score, result.won);
    }
    if (phase === 'setup') gameRecordedRef.current = false;
  }, [online?.myPlayerId, phase, players, recordEnd]);

  const resetGame = () => {
    if (online && !online.isHost) return;
    setPhase('setup');
    setPlayers([]);
    setCurrentRound(1);
  };

  // Keep the roster and settings, start a new match with fresh scores.
  const playAgain = () => {
    if (online && !online.isHost) return;
    gameRecordedRef.current = false;
    setMatchId(crypto.randomUUID());
    setPlayers(prev => prev.map(player => ({ ...player, score: 0 })));
    setCurrentRound(1);
    setDeckPos(0);
    setHistory([]);
    const freshDeck = shuffle(getTHISORTHAT_PAIRS());
    setDeck(freshDeck);
    startRound(0, undefined, mode, speedTimer, freshDeck);
  };

  const winner = useMemo(() =>
    [...players].sort((a, b) => b.score - a.score)[0], [players]);

  /* ---- Online: host broadcast helper ---- */
  const broadcastGameState = useCallback(() => {
    if (!online?.isHost) return;
    online.broadcast('game-state', {
      phase, phaseStartsAt, currentRound, matchId, totalRounds, mode, speedTimer, history,
      speedRemaining: speedTimerHook.timeLeft, debateRemaining: debateTimer.timeLeft,
      currentPair,
      roundVotes,
      players,
    });
  }, [online, phase, phaseStartsAt, currentRound, matchId, totalRounds, mode, speedTimer, history, currentPair, roundVotes, players, speedTimerHook.timeLeft, debateTimer.timeLeft]);

  /* ---- Online: host broadcasts on state change ---- */
  useEffect(() => {
    broadcastGameState();
  }, [broadcastGameState]);

  /* ---- Online: handshake — host replies to late joiners with full state ---- */
  useEffect(() => {
    if (!online?.isHost) return;
    return online.onBroadcast('request-state', () => broadcastGameState());
  }, [online, broadcastGameState]);

  /* ---- Online: host merges votes coming from non-hosts ---- */
  const applyVoteLocally = useCallback((playerId: string, choice: 'A' | 'B') => {
    setRoundVotes(prev => prev[playerId] ? prev : { ...prev, [playerId]: choice });
  }, []);

  useEffect(() => {
    if (!online?.isHost) return;
    return online.onBroadcast('player-action', (data) => {
      if (phase === 'voting' && online.isConnected !== false && validBallot(data, voteTurn, players.map(p => p.id))
        && (!timedDuel(mode) || !clocksRun || acceptInput({ deadline: speedDeadline.current, playerId: data.playerId, sceneId: voteTurn, graceMs: 750 }))) {
        applyVoteLocally(data.playerId, data.choice);
      }
    });
  }, [online, phase, players, voteTurn, applyVoteLocally, mode, clocksRun]);

  /* ---- Host: speed votes after the visible clock ran out are late (F12); the deadline follows pauses ---- */
  const speedDeadline = useRef(Number.POSITIVE_INFINITY);
  useEffect(() => { speedDeadline.current = deadline(serverClock.now(), speedTimerHook.timeLeft * 1000 + 1000); }, [speedTimerHook.timeLeft]);

  /* ---- Host: per-person time for each guest, removed players leave the round ---- */
  const guestTurn = handover.activeGuest ?? '';
  useEffect(() => {
    if (guestTurn && timedDuel(mode) && phase === 'voting') { speedTimerHook.reset(speedTimer); speedTimerHook.start(); }
  }, [guestTurn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!online?.isHost || phase !== 'voting' || !ballotComplete(players, roundVotes)) return;
    if (timedDuel(mode)) speedTimerHook.pause();
    if (mode === 'debatte') {
      debateTimer.reset(discussionSeconds);
      debateTimer.start();
      setPhase('debate');
    } else {
      setPhase('reveal');
    }
  }, [online?.isHost, phase, players, roundVotes, mode, speedTimerHook, debateTimer]);
  const removedKey = online?.removedPlayerIds?.join(',') ?? '';
  useEffect(() => {
    if (!online?.isHost) return;
    const drop = dropVoters(players, roundVotes, online.removedPlayerIds ?? []);
    if (!drop) return;
    setPlayers(drop.players); setRoundVotes(drop.votes);
  }, [removedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- Online: non-host syncs game-state ---- */
  const subscribePhase = useEventCallback(() => {
    if (!online || online.isHost) return;
    return online.onBroadcast('game-state', (data) => {
      if (typeof data.matchId === 'string') setMatchId(data.matchId);
      if (data.phase) setPhase(data.phase as Phase);
      if (data.mode) setMode(data.mode as string);
      if (typeof data.speedRemaining === 'number') speedTimerRef.current?.reset(data.speedRemaining);
      if (typeof data.debateRemaining === 'number') debateTimerRef.current.reset(data.debateRemaining);
      if (typeof data.totalRounds === 'number') setTotalRounds(data.totalRounds);
      if (typeof data.speedTimer === 'number') setSpeedTimer(data.speedTimer);
      if (Array.isArray(data.history)) setHistory(data.history as RoundVote[]);
      if (data.currentRound) setCurrentRound(data.currentRound as number);
      if (data.currentPair) setCurrentPair(data.currentPair as ThisOrThatPair);
      if (data.roundVotes) setRoundVotes(data.roundVotes as Record<string, 'A' | 'B'>);
      receivePhaseStart(data.phaseStartsAt);
      if (data.players) {
        setPlayers(data.players as Player[]);
      }
    });
  });
  useEffect(() => subscribePhase(), [online, subscribePhase]);

  /* ---- Online: non-host requests current state once on mount ---- */
  const requestedStateRef = useRef(false);
  useEffect(() => {
    if (!online || online.isHost || requestedStateRef.current) return;
    requestedStateRef.current = true;
    online.broadcast('request-state', {});
  }, [online]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const startReplay = useRef(handleStart);
  startReplay.current = handleStart;
  useEffect(() => {
    if (phase !== 'setup' || !online?.isHost || online.players.length < 2 || !previousDeck
      || previousDeck.room !== online.roomCode || !takeReplay(online.roomCode, 'this-or-that')) return;
    startReplay.current(online.players.map(p => ({ ...p, avatar: p.avatar ?? '' })), previousDeck.mode, previousDeck.settings);
  }, [phase, online]);

  if (phase === 'setup' && online && !online.isHost) return <OnlineWaiting />;
  if (handover.overlay) return handover.overlay; // phone in transit: only the opaque pass screen
  if (phase === 'setup') {
    return (
      <ThisOrThatSetup
        onStart={handleStart}
        onlinePlayers={online?.players}
        haptics={haptics}
      />
    );
  }

  return (
    <GameStage gameId="this-or-that" className="duel-shell duel-play flex flex-col" data-host={online?.isHost}>
      {blocker}
      <header className="duel-header">
        <button
          onClick={() => (view === 'gameOver' ? navigate('/games') : exitGuard.request())}
          className={`p-2 text-[#a8abb3] hover:text-white${hasShellBackButton() ? ' invisible pointer-events-none' : ''}`}
          aria-hidden={hasShellBackButton()}
          tabIndex={hasShellBackButton() ? -1 : undefined}
          aria-label={t('common.back')}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="duel-meta">
          <span>{t('games.thisorthat.roundIndicator', { current: currentRound, total: totalRounds })}</span>
          <div className="duel-progress" aria-hidden="true">
            <span style={{ width: `${100 * currentRound / totalRounds}%` }} />
          </div>
        </div>
        <span className="duel-category">{currentPair?.category}</span>
      </header>

      <AnimatePresence mode="wait">
        {/* VOTING — full-bleed A/B panels with floating VS medallion */}
        {view === 'voting' && currentPair && (
          <TotVoting key="voting" online={online} localVoter={localVoter} pending={pending} inputLocked={!!blocker} players={players} roundVotes={roundVotes} voterIdx={voterIdx}
            totalRounds={totalRounds} currentRound={currentRound} mode={mode} speedTimeLeft={speedTimerHook.timeLeft}
            currentPair={currentPair} haptics={haptics} castVote={castVote} />
        )}

        {/* DEBATE */}
        {view === 'debate' && currentPair && (
          <TotDebate key="debate" voteStats={voteStats} online={online} currentPair={currentPair} debateTimeLeft={debateTimer.timeLeft} endDebate={endDebate} />
        )}

        {view === 'reveal' && phase !== 'voting' && currentPair && (
          <TotReveal key="reveal" online={online} currentPair={currentPair} currentRound={currentRound} totalRounds={totalRounds}
            players={players} roundVotes={roundVotes} voteStats={voteStats} inputLocked={!!blocker} haptics={haptics} nextRound={nextRound} />
        )}

        {view === 'gameOver' && winner && (
          <TotGameOver key="over" online={online} players={players} winner={winner} newAchievements={newAchievements}
            clearAchievements={clearAchievements} playAgain={playAgain} onOtherGame={() => navigate('/games')} />
        )}
      </AnimatePresence>

      <ConfirmExitDialog {...exitGuard.dialogProps} accent="#df8eff" />
    </GameStage>
  );
}
