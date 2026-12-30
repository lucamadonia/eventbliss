import { useTranslation } from 'react-i18next';
import TVRankStage from './components/TVRankStage';
import { rankForDisplay } from './tv-ranking';
import { withPartyContext } from './withPartyContext';
import type { TVScore } from './useTVConnection';
import type { PartyNightState } from './party-types';

/** Between rounds there is no ceremonial delay. A new score updates the existing row. */
export default function TVLeaderboard({ scores, previousRanks, party }: {
  scores: TVScore[];
  previousRanks?: Record<string, number>;
  party?: PartyNightState | null;
}) {
  const { t } = useTranslation();
  const entries = withPartyContext(rankForDisplay(scores, previousRanks), party);
  return <TVRankStage kind="round" entries={entries} accent="#94ebff"
    label={party?.active ? t('tv.partyNight.title', 'Party Night') : 'EventBliss'}
    title={t('tv.standings', 'Zwischenstand')}
    tableTitle={t('tv.leaderboard', 'Rangliste')} />;
}
