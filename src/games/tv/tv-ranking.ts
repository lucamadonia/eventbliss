import type { PartyStanding } from './party-types';

export type RankingEntry = PartyStanding & { partyRank?: number; partyPoints?: number };
export interface ScoreEntry {
  id?: string;
  name: string;
  avatar?: string;
  color?: string;
  score: number;
  partyRank?: number;
  partyPoints?: number;
}

/** Shared places use competition ranking (1, 1, 3), including zero and negative scores. */
export function scoreRank(sorted: readonly { score?: number }[], index: number) {
  const score = sorted[index].score ?? 0;
  while (index > 0 && (sorted[index - 1].score ?? 0) === score) index--;
  return index + 1;
}

/** Only for score-based games. Party totals and games with special win conditions
 * supply their own places. Never turn raw game scores into placement points here. */
export function rankForDisplay(scores: ScoreEntry[], previousRanks?: Record<string, number>): RankingEntry[] {
  const sorted = [...scores].sort((a, b) => b.score - a.score);
  const seen = new Map<string, number>();
  return sorted.map((player, index) => {
    // Older TV payloads carry no ids. A change of place must not change the key.
    const key = player.id ?? JSON.stringify([player.name, player.color]);
    const occurrence = seen.get(key) ?? 0;
    seen.set(key, occurrence + 1);
    const rank = scoreRank(sorted, index);
    const previous = previousRanks?.[player.name];
    return {
      ...player,
      id: occurrence ? key + ':' + occurrence : key,
      color: player.color || '#df8eff',
      points: player.score,
      rank,
      prevRank: typeof previous === 'number' ? previous : null,
      gamesWon: rank === 1 ? 1 : 0,
      streak: 0,
    };
  });
}
