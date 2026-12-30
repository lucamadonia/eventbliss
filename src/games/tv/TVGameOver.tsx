import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Trophy } from 'lucide-react';
import { playableGames } from '@/lib/playable-games';
import TVRankStage from './components/TVRankStage';
import { rankForDisplay } from './tv-ranking';
import type { TVScore } from './useTVConnection';

export default function TVGameOver({ scores, gameId }: { scores: TVScore[]; gameId?: string }) {
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const entries = rankForDisplay(scores);
  const [winner, runnerUp] = entries;
  const game = playableGames.find(g => g.id === gameId);
  const [beat, setBeat] = useState(reduced ? 2 : 0);
  useEffect(() => {
    if (reduced) { setBeat(2); return; }
    const show = window.setTimeout(() => setBeat(1), 760);
    const table = window.setTimeout(() => setBeat(2), 1450);
    return () => { window.clearTimeout(show); window.clearTimeout(table); };
  }, [reduced]);

  const joint = entries.filter(entry => entry.rank === 1);
  const tie = joint.length > 1;
  return <TVRankStage kind="game" entries={entries} beat={beat}
    label={game ? t(game.nameKey) : t('games.results.gameOver')}
    title={!winner ? t('games.results.gameOver') : !beat ? t('tv.andTheWinnerIs') + ' …'
      : tie ? t('tv.partyNight.champions') : t('games.results.gameOver')}
    tableTitle={t('games.results.leaderboard')}
    reveal={beat >= 1} showTable={beat >= 2} celebrate={beat >= 1 && !!winner}
    detail={runnerUp && <p className="tv-result-line" data-testid="tv-gameover-margin">
      <Trophy aria-hidden />
      {joint.length > 3 ? t('tvCinema.wordpress.points', { count: winner.points }) : tie ? t('tv.partyNight.championsLine', {
        name: new Intl.ListFormat(i18n.language).format(joint.map(p => p.name)),
        points: winner.points.toLocaleString(i18n.language),
      }) : t('tv.winnerLead', { margin: winner.points - runnerUp.points, name: runnerUp.name })}
    </p>} />;
}
