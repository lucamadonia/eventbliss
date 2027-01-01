import { useTranslation } from 'react-i18next';
import type { Scene } from '@/games/party/scene-schedule';
import { playableGames } from '@/lib/playable-games';
import { SceneCountdown } from './SceneCountdown';
import { gameStageStyle } from "./game-theme";
import './game-show.css';

/** Phone and TV use the same scene clock. Artwork never gates the start. */
export function GameShowCountdown({ scene, onGo }: { scene: Scene; onGo?: () => void }) {
  const { t } = useTranslation();
  const id = (scene.data as { gameId?: unknown } | null)?.gameId;
  const game = playableGames.find(entry => entry.id === id);
  return <div className="game-show" style={gameStageStyle(game?.id ?? '')}>
    <div className="game-show-bill">
      {game && <img src={game.image} alt="" decoding="async" />}
      <div>
        <p>{t('partyShow.getReady')}</p>
        {game && <h2>{t(game.nameKey)}</h2>}
      </div>
    </div>
    <div className="game-show-clock">
      <SceneCountdown scene={scene} digits={3} onGo={onGo} />
    </div>
  </div>;
}
