import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Play, RotateCcw } from 'lucide-react';
import { playableGames } from '@/lib/playable-games';
import { GameStage, StageAction } from './GameStage';
import { clearSnapshot, loadSnapshot, useSnapshotSlot } from './useGameSnapshot';

/** Decide before mounting the engine so the old timer cannot run behind a setup screen. */
export function SavedGameChoice({ gameId, children }: { gameId: string; children: ReactNode }) {
  const { t } = useTranslation();
  const slot = useSnapshotSlot(gameId);
  const [choosing, setChoosing] = useState(() => !slot.scope && !!loadSnapshot(slot));
  const game = playableGames.find(entry => entry.id === gameId);
  if (!choosing || !game) return <>{children}</>;
  return <GameStage gameId={gameId} className="grid place-items-center">
    <section className="mx-auto grid w-full max-w-sm gap-4 text-center" data-testid="saved-game-choice">
      <img className="mx-auto aspect-square w-36 -rotate-6 rounded-[2rem] shadow-xl" src={game.image} alt="" />
      <h1 className="stage-title mx-auto mt-4">{t(game.nameKey)}</h1>
      <p className="mb-2 text-base text-white/80">{t('partyShow.savedGame')}</p>
      <StageAction data-testid="resume-saved-game" onClick={() => setChoosing(false)}>
        <Play size={20} aria-hidden />{t('games.play.resume')}
      </StageAction>
      <StageAction variant="secondary" data-testid="start-fresh-game"
        onClick={() => { clearSnapshot(slot); setChoosing(false); }}>
        <RotateCcw size={20} aria-hidden />{t('partyShow.freshGame')}
      </StageAction>
    </section>
  </GameStage>;
}
