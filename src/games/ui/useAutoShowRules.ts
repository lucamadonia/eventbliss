import { useState } from 'react';
import { normalizeGameId } from './game-rules';

/**
 * Hook: auto-show rules on first play of each game.
 * sessionStorage is only set when the modal is CLOSED (not on open).
 */
export function useAutoShowRules(gameId: string, autoOpen = true) {
  const nid = normalizeGameId(gameId);
  const key = `eb.rules-seen.${nid}`;

  const unseen = (id: string) => {
    if (!autoOpen || !id) return false;
    try { return !sessionStorage.getItem(`eb.rules-seen.${id}`); } catch { return false; }
  };
  // GamesHub stays mounted while /games changes to /games/:id. Keep the
  // visibility tied to the current game so first-play rules appear there too.
  const [visibility, setVisibility] = useState(() => ({ id: nid, show: unseen(nid) }));
  const show = visibility.id === nid ? visibility.show : unseen(nid);

  return {
    showRules: show,
    openRules: () => setVisibility({ id: nid, show: true }),
    closeRules: () => {
      setVisibility({ id: nid, show: false });
      try { sessionStorage.setItem(key, "1"); } catch { /* private mode */ }
    },
  };
}
