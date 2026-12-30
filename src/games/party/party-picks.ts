import type { ControllerPartyData } from './controller-api';
import { controllerGameAvailability } from './party-availability';
import type { PlayableGame } from '@/lib/playable-games';

export const moods = ['chill', 'action', 'think'] as const;
export type Mood = typeof moods[number];

const preferences: Record<Mood, string[]> = {
  chill: ['this-or-that', 'emoji-raten', 'wer-bin-ich', 'ohrwurm', 'story-builder', 'flaschendrehen', 'wahrheit-pflicht', 'brew'],
  action: ['hitbuzzer', 'bomb', 'headup', 'pantomime', 'schnellzeichner', 'taboo', 'drueck-das-wort', 'category'],
  think: ['fake-or-fact', 'split-quiz', 'hochstapler', 'geteilt-gequizzt', 'pixeljagd', 'wo-ist-was', 'closeenough'],
};

/** Startable titles only. Prefer a fresh game involving every seat, then mood and group size. */
export function partyPicks(data: ControllerPartyData, visible: readonly PlayableGame[], mood: Mood) {
  const planned = new Set(data.party.playlist.slice(data.results.length));
  const order = preferences[mood];
  return visible.flatMap(game => {
    const fit = controllerGameAvailability(game.id, data);
    if (!fit.startable || planned.has(game.id)) return [];
    const index = order.indexOf(game.id);
    const played = data.results.filter(r => r.game_id === game.id).length;
    const group = fit.activePlayers >= 6 && game.minPlayers >= 3;
    const score = (index < 0 ? 0 : 55 - index) + (group ? 10 : 0) - 25 * played - 100 * fit.sittingOut;
    return [{ game, fit, score }];
  }).sort((a,b) => b.score - a.score);
}

export function replayList(data: ControllerPartyData, visible: readonly PlayableGame[]) {
  const { playlist, status } = data.party;
  const last = data.results.at(-1)?.game_id;
  if (status !== 'lobby' || !last || !visible.some(g => g.id === last)
    || !controllerGameAvailability(last, data).startable || data.results.length > playlist.length) return null;
  const next = data.results.length;
  if (playlist[next] === last) return playlist;
  if (playlist.length >= 30) return null;
  return [...playlist.slice(0,next), last, ...playlist.slice(next)];
}
