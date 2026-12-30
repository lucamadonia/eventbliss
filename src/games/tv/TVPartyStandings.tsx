import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TrendingUp } from 'lucide-react';
import type { useTVAudio } from './TVAudioManager';
import TVPartyRoadmap from './components/TVPartyRoadmap';
import TVRankStage from './components/TVRankStage';
import type { PartyNightState } from './party-types';

/** Stay on the requested standings until the host or TV chooses another scene.
 * The illustrated route moves along the bottom. The full map has its own view. */
export default function TVPartyStandings({ party, audio }: { party: PartyNightState; audio?: ReturnType<typeof useTVAudio> }) {
  const { t } = useTranslation();
  const audioRef = useRef(audio);
  audioRef.current = audio;
  const standings = [...party.standings].sort((a, b) => a.rank - b.rank || b.points - a.points);
  const leader = standings[0];
  const leadChange = leader?.rank === 1 && standings[1]?.rank !== 1 && (leader.prevRank ?? 1) > 1;
  const hasLeader = !!leader;
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!hasLeader) return;
    const stopDrumroll = audioRef.current?.playDrumroll();
    const timers = [
      setTimeout(() => {
        stopDrumroll?.();
        audioRef.current?.playFanfare();
        setBeat(1);
      }, 1100),
      setTimeout(() => setBeat(2), 1850),
      setTimeout(() => {
        setBeat(3);
        audioRef.current?.playChime();
      }, 2700),
    ];
    return () => { stopDrumroll?.(); timers.forEach(clearTimeout); };
  }, [hasLeader]);

  return <TVRankStage kind="between" entries={standings} beat={beat}
    label={party.lastGameName ? t('tv.partyNight.afterGame', { game: party.lastGameName }) : t('tv.partyNight.title')}
    title={t('tv.partyNight.standingsEyebrow')} tableTitle={t('tv.partyNight.tonightTotal')}
    reveal={beat >= 1} showTable={beat >= 2} celebrate={beat >= 1 && leadChange}
    detail={leadChange && <p className="tv-result-line"><TrendingUp aria-hidden />
      {t('tv.partyNight.leadChange', { name: leader.name })}
    </p>}
    footer={beat >= 3 && <TVPartyRoadmap playlist={party.playlist} index={party.finishedThrough ?? party.index} />} />;
}
