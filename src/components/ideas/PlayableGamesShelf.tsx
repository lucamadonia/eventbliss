import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Play, Lock, ChevronRight } from "lucide-react";
import { playableGames, GAME_BADGE_KEY } from "@/lib/playable-games";
import { visibleGames } from "@/lib/app-switches";
import { useHiddenGames } from "@/hooks/useHiddenGames";
import { useHaptics } from "@/hooks/useHaptics";
import { usePartyAccess } from "@/hooks/usePartyAccess";

/** The same catalog and routes as Games, separate from the offline instructions. */
export function PlayableGamesShelf() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const haptics = useHaptics();
  const { isPremium } = usePartyAccess();
  const games = visibleGames(playableGames, useHiddenGames());
  if (!games.length) return null;

  return (
    <section className="idea-playable">
      <h2>
        <button type="button" onClick={() => { haptics.light(); navigate("/games"); }}>
          {t("native.ideas.playableTitle")}
          <span>{t("native.ideas.playableAll")}<ChevronRight className="rtl:rotate-180" /></span>
        </button>
      </h2>
      <div className="idea-games no-scrollbar">
        {games.map(game => {
          const locked = game.tier === "premium" && !isPremium;
          return (
            <button type="button" key={game.id} onClick={() => {
              haptics.medium(); navigate("/games/" + game.id);
            }}>
              <span className="idea-game-image">
                <img src={game.image} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />
                {game.badge && <span className="idea-badge">{t(GAME_BADGE_KEY[game.badge])}</span>}
                <span className="idea-play-icon">
                  {locked ? <Lock /> : <Play className="fill-current" />}
                  <span className="sr-only">{locked ? t("premium.badge") : t("native.ideas.playableCta")}</span>
                </span>
              </span>
              {t(game.nameKey)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default PlayableGamesShelf;
