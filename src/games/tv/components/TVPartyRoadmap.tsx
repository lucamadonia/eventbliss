import { Check, Gamepad2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { playableGames } from '@/lib/playable-games';
import type { PartyPlaylistItem } from '../party-types';

/** Keep the complete route and the next game's original cover in sight alongside the scores. */
export default function TVPartyRoadmap({ playlist, index }: { playlist: PartyPlaylistItem[]; index: number }) {
  const { t } = useTranslation();
  if (!playlist.length) return null;
  const next = playlist[index];
  return <footer className="tv-ranks-footer">
    <div className="tv-route-strip">
      <section>
        <p>{t('tv.partyNight.roadmapTitle', 'Der Abend')}</p>
        <b>{Math.min(index, playlist.length)} / {playlist.length}</b>
      </section>
      <div>
        {playlist.map((item, i) => {
          const image = playableGames.find(game => game.id === item.gameId)?.image;
          return <span key={i + item.gameId} className="tv-route-thumb" data-next={i === index}
            data-done={i < index} aria-current={i === index ? 'step' : undefined}>
            {image ? <img src={image} alt={item.name} /> : <Gamepad2 aria-label={item.name} />}
            {i < index && <Check aria-hidden strokeWidth={3} />}
          </span>;
        })}
      </div>
      {next && <section className="tv-route-next">
        <p>{t('tv.partyNight.upNext', 'Als Nächstes')}</p>
        <b>{next.name}</b>
      </section>}
    </div>
  </footer>;
}
