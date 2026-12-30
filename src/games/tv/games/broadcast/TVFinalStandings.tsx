import { useTranslation } from 'react-i18next';
import { rankForDisplay, type ScoreEntry } from '../../tv-ranking';
import TVRankStage from '../../components/TVRankStage';

export type StandingPlayer = ScoreEntry;

/** Score-based final scene inside a game. The game's own phase cue owns the audio. */
export default function TVFinalStandings({ players, title, accent, unit }: {
  players: StandingPlayer[]; title?: string; accent?: string; unit?: string;
}) {
  const { t } = useTranslation();
  return <TVRankStage kind="game" entries={rankForDisplay(players)} unit={unit} accent={accent}
    celebrate={players.length > 0} label={t('games.results.gameOver')}
    title={title ?? t('tvCinema.finalStandings', 'Endstand')} tableTitle={t('tv.leaderboard')} />;
}
