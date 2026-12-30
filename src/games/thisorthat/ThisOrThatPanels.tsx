import type { ComponentProps } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, MessageSquare, RotateCcw, Trophy } from 'lucide-react';
import { timedDuel, type duelResult } from './duel-modes';
import { useTranslation } from 'react-i18next';
import { DuelArt } from './DuelArt';
import { hasShellBackButton } from '@/games/ui/shell-back';
import { GameEndOverlay } from '../social/GameEndOverlay';
import { StageAction } from '../ui/GameStage';
import type { OnlineGameProps } from '../multiplayer/OnlineGameTypes';
import { DuelBallot } from './DuelBallot';
import type { ThisOrThatPair } from './thisorthat-content';

type Choice = 'A' | 'B';
interface Seat {
  id: string;
  name: string;
  color: string;
  avatar: string;
  score: number;
}
type Haptics = { light: () => unknown; medium: () => unknown };

/** Ballot. Online: own phone votes at once; 🔁 guests on this phone get a fresh ballot each (localVoter). */
export function TotVoting({
  online,
  localVoter,
  players,
  roundVotes,
  voterIdx,
  totalRounds,
  currentRound,
  mode,
  speedTimeLeft,
  pending,
  inputLocked,
  currentPair,
  haptics,
  castVote,
}: {
  online?: OnlineGameProps;
  localVoter: string | null;
  players: Seat[];
  roundVotes: Record<string, Choice>;
  voterIdx: number;
  totalRounds: number;
  currentRound: number;
  mode: string;
  speedTimeLeft: number;
  pending?: Choice;
  inputLocked: boolean;
  currentPair: ThisOrThatPair;
  haptics: Haptics;
  castVote: (choice: Choice) => void;
}) {
  const { t } = useTranslation();
  const myId = online?.myPlayerId;
  const iAlreadyVoted = !!online && !localVoter;
  const guestVoter = online && localVoter && localVoter !== myId ? players.find((p) => p.id === localVoter) : undefined;
  const votedCount = players.filter(p => roundVotes[p.id]).length;
  const voter = guestVoter ?? (!online ? players[voterIdx] : null);
  const ownVote = online && iAlreadyVoted && (!online.isHost || !online.players.some(p => p.controlledBy))
    ? roundVotes[online.myPlayerId] : undefined;
  const tap = (choice: 'A' | 'B') => {
    if (iAlreadyVoted || pending) return;
    void haptics.medium();
    castVote(choice);
  };
  return (
    <motion.div
      key="voting"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="duel-voting"
    >
      <div className="duel-prompt">
        <h1 aria-live="polite">
          {voter ? <><bdi>{voter.name}</bdi> {t('games.thisorthat.playerChooses')}</> : t('games.thisorthat.yourChoice')}
        </h1>
        {timedDuel(mode) && <strong data-urgent={speedTimeLeft <= 2}>{speedTimeLeft}s</strong>}
      </div>
      <DuelBallot
        key={currentRound}
        a={currentPair.optionA} b={currentPair.optionB} choose={tap}
        locked={inputLocked || iAlreadyVoted || !!pending || online?.isConnected === false}
        selected={ownVote} pending={pending}
        label={t('games.thisorthat.choose')}
      />
      <div className="duel-tally" role="status">
        <div className="duel-faces" aria-hidden="true">
          {players.slice(0, 5).map(p => (
            <span key={p.id} data-voted={!!roundVotes[p.id]}>{p.avatar || p.name.slice(0, 1)}</span>
          ))}
        </div>
        {iAlreadyVoted
          ? t('games.thisorthat.waitingForOthers', { voted: votedCount, total: players.length })
          : t('tvCinema.thisOrThat.votedCount', { count: votedCount, total: players.length })}
      </div>
    </motion.div>
  );
}

export function TotDebate({
  online,
  currentPair,
  voteStats,
  debateTimeLeft,
  endDebate,
}: {
  online?: OnlineGameProps;
  currentPair: ThisOrThatPair;
  voteStats: ReturnType<typeof duelResult>;
  debateTimeLeft: number;
  endDebate: () => void;
}) {
  const { t } = useTranslation();
  return (
    <motion.div
      key="debate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col items-center justify-center gap-5 px-4"
    >
      <MessageSquare className="w-10 h-10 text-[#ff6b98]" />
      <h2 className="text-2xl font-extrabold">{t('games.thisorthat.debateTitle')}</h2>
      <p className="text-white/40 text-sm text-center">{t('games.thisorthat.debateHint')}</p>
      <div className="text-4xl font-mono font-black text-[#ff6b98]">{debateTimeLeft}s</div>
      <div className="flex gap-4 w-full max-w-sm">
        <div className="flex-1 rounded-2xl bg-[#df8eff]/10 border border-[#df8eff]/20 p-4 text-center">
          <span className="text-lg font-bold text-[#ff85af]">{currentPair.optionA} · {voteStats.aPct}%</span>
        </div>
        <div className="text-white/20 self-center font-bold">vs</div>
        <div className="flex-1 rounded-2xl bg-[#8ff5ff]/10 border border-[#8ff5ff]/20 p-4 text-center">
          <span className="text-lg font-bold text-[#8ff5ff]">{currentPair.optionB} · {voteStats.bPct}%</span>
        </div>
      </div>
      <motion.button
        whileTap={{ scale: 0.97 }}
        disabled={!!online && !online.isHost}
        onClick={endDebate}
        className="mt-4 px-8 py-3 rounded-2xl bg-white/10 border border-white/10 text-white/60 font-bold text-sm"
      >
        {t('games.thisorthat.debateSkip')}
      </motion.button>
    </motion.div>
  );
}

export function TotReveal({
  online,
  currentPair,
  currentRound,
  totalRounds,
  players,
  roundVotes,
  voteStats,
  inputLocked,
  haptics,
  nextRound,
}: {
  online?: OnlineGameProps;
  currentPair: ThisOrThatPair;
  currentRound: number;
  totalRounds: number;
  players: Seat[];
  roundVotes: Record<string, Choice>;
  inputLocked: boolean;
  voteStats: { total: number; aCount: number; bCount: number; aPct: number; bPct: number };
  haptics: Haptics;
  nextRound: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="duel-verdict">
      <h1>{t(voteStats.aCount === voteStats.bCount ? 'games.thisorthat.tie' : 'tvCinema.thisOrThat.majority')}</h1>
      <div className="duel-results-grid">
        {(['A', 'B'] as const).map((side, i) => {
          const count = i === 0 ? voteStats.aCount : voteStats.bCount;
          const percent = i === 0 ? voteStats.aPct : voteStats.bPct;
          const option = i === 0 ? currentPair.optionA : currentPair.optionB;
          return (
            <section key={side} data-winner={count > voteStats.total / 2} data-side={side} className="duel-result-column">
              <div className="duel-result-top">
                <DuelArt side={side} option={option} />
                <h2 dir="auto">{option}</h2>
                <strong>{percent}<small>%</small></strong>
              </div>
              <div className="duel-result-track">
                <span style={{ width: `${percent}%` }} />
              </div>
              <div className="duel-result-voters">
                {players
                  .filter((p) => roundVotes[p.id] === side)
                  .map((p) => (
                    <span key={p.id}><bdi>{p.name}</bdi></span>
                  ))}
              </div>
            </section>
          );
        })}
      </div>
      {online && !online.isHost ? <p className="duel-tally" role="status">{t('tvLobby.waitingForHost')}</p> : <StageAction
        data-testid="duel-next" disabled={inputLocked} className="w-full mt-5"
        onClick={() => {
          void haptics.light();
          nextRound();
        }}
      >
        {t(currentRound >= totalRounds ? 'games.results.gameOver' : 'games.play.next')}
        <ArrowRight size={20} />
      </StageAction>}
    </div>
  );
}

export function TotGameOver({
  online,
  players,
  winner,
  newAchievements,
  clearAchievements,
  playAgain,
  onOtherGame,
}: {
  online?: OnlineGameProps;
  players: Seat[];
  winner: Seat;
  newAchievements: ComponentProps<typeof GameEndOverlay>['achievements'];
  clearAchievements: () => void;
  playAgain: () => void;
  onOtherGame: () => void;
}) {
  const { t } = useTranslation();
  const winners = players.filter(p => p.score === winner.score);
  return (
    <motion.div
      key="over"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col items-center justify-center gap-5 px-4 py-8 max-w-lg mx-auto w-full"
    >
      <GameEndOverlay achievements={newAchievements} onDismiss={clearAchievements} />
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.5 }}>
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20">
          <Trophy className="w-8 h-8 text-amber-400" />
        </div>
      </motion.div>
      <h2 className="text-3xl font-extrabold text-[#ff85af] neon-glow">{t('games.results.gameOver')}</h2>
      <div className="text-lg font-bold text-[#8ff5ff]">
        {winners.length > 1
          ? <>{t('games.thisorthat.tie')} · <bdi>{winners.map(p => p.name).join(', ')}</bdi></>
          : t('games.thisorthat.playerWins', { name: winner.name })}
      </div>
      <div className="w-full space-y-2 max-h-64 overflow-y-auto">
        {[...players]
          .sort((a, b) => b.score - a.score)
          .map((p, i) => (
            <div key={p.id} className="flex items-center gap-3 bg-[#1b2028] border border-[#44484f]/20 rounded-2xl px-4 py-3">
              <span className="text-white/30 text-sm font-bold w-5">#{players.filter((other) => other.score > p.score).length + 1}</span>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ backgroundColor: p.color }}
              >
                {p.avatar}
              </div>
              <span className="flex-1 text-white/80 font-semibold truncate">{p.name}</span>
              <span className="text-[#8ff5ff] font-bold">{t('games.thisorthat.scorePoints', { score: p.score })}</span>
            </div>
          ))}
      </div>
      <div className="w-full space-y-3 mt-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!!online && !online.isHost}
          onClick={playAgain}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#df8eff] to-[#8ff5ff] text-[#0a0e14] py-4 rounded-2xl h-14 font-extrabold shadow-[0_0_25px_rgba(207,150,255,0.25)]"
        >
          <RotateCcw className="w-4 h-4" /> {t('games.results.playAgain')}
        </motion.button>
        {!hasShellBackButton() && (
          <button
            onClick={onOtherGame}
            className="w-full py-3.5 rounded-2xl border border-white/10 text-white/50 text-sm font-semibold hover:bg-white/[0.04] transition-colors"
          >
            {t('games.results.otherGame')}
          </button>
        )}
      </div>
    </motion.div>
  );
}
