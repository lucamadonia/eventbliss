import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Brain, Coffee, Plus, Shuffle, Zap } from 'lucide-react';
import type { ControllerPartyData } from '@/games/party/controller-api';
import { setControllerPlaylist } from '@/games/party/controller-session';
import { moods, partyPicks, type Mood } from '@/games/party/party-picks';
import type { PlayableGame } from '@/lib/playable-games';
import { gameStageStyle } from "@/games/ui/game-theme";
import './party-show.css';

const icons = { chill: Coffee, action: Zap, think: Brain };

export function PartySuggestions({ data, games, busy }: { data: ControllerPartyData; games: readonly PlayableGame[]; busy: boolean }) {
  const { t } = useTranslation();
  const [mood, setMood] = useState<Mood>('chill');
  const [offset, setOffset] = useState(0);
  const picks = partyPicks(data, games, mood);
  if (!picks.length || data.party.playlist.length >= 30) return null;
  const { game, fit } = picks[offset % picks.length];
  const add = async () => {
    await setControllerPlaylist([...data.party.playlist, game.id]);
    setOffset(0);
  };
  return <section className="show-picks" data-testid="party-picks" style={gameStageStyle(game.id)}>
    <h2>{t('partyShow.mood')}</h2>
    <div className="show-moods" role="group" aria-label={t('partyShow.mood')}>
      {moods.map(key => {
        const Icon = icons[key];
        return <button type="button" key={key} aria-pressed={key === mood} data-testid={'mood-' + key}
          onClick={() => { setMood(key); setOffset(0); }}><Icon size={16} aria-hidden />{t(`partyShow.${key}`)}</button>;
      })}
    </div>
    <div className="show-suggestion" data-testid="party-suggestion" data-game={game.id}>
      <img src={game.image} alt="" />
      <div aria-live="polite">
        <small>{t('partyShow.groupSize', { count: fit.activePlayers })}</small>
        <h3>{t(game.nameKey)}</h3>
        <p>{t(game.descKey)}</p>
      </div>
      <footer>
        <button type="button" data-testid="suggestion-add" disabled={busy} onClick={() => void add().catch(() => {})}>
          <Plus size={19} aria-hidden />{t('partyShow.add')}
        </button>
        {picks.length > 1 && <button type="button" disabled={busy} aria-label={t('partyShow.shuffle')}
          data-testid="suggestion-shuffle" onClick={() => setOffset(n => n+1)}><Shuffle size={20} /></button>}
      </footer>
    </div>
  </section>;
}
