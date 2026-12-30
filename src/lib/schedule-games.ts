import { estimateGameMinutes } from '@/components/native/party/setlist';
import { playableGames, type PlayableGame } from '@/lib/playable-games';
import { PRODUCTION_URL } from '@/lib/platform';

export interface TimedActivity {
  day_date: string;
  start_time: string | null;
  end_time: string | null;
  description?: string | null;
}

export function minuteOfDay(time?: string | null): number | undefined {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) return;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function timeLabel(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
}

export function previousDay(day: string) {
  return new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
}

// Treat intervals as half-open. An unknown finish cannot promise a free slot.
// Only gaps between known appointments are suggested automatically.
export function gameWindows(day: string, activities: readonly TimedActivity[]) {
  const yesterday = previousDay(day);
  const occupied: { start: number; end: number }[] = [];
  for (const item of activities) {
    const start = minuteOfDay(item.start_time);
    const end = minuteOfDay(item.end_time);
    if (item.day_date === yesterday && start != null && end != null && end < start && end > 0) {
      occupied.push({ start: 0, end });
    }
    if (item.day_date !== day || (start == null && end == null)) continue;
    occupied.push({ start: start ?? 0, end: end != null && (start == null || end > start) ? end : 1440 });
  }
  occupied.sort((a, b) => a.start - b.start);
  const gaps: { start: number; end: number }[] = [];
  let until = 0;
  for (const interval of occupied) {
    if (until && interval.start > until) gaps.push({ start: until, end: interval.start });
    until = Math.max(until, interval.end);
  }
  const available = (start: number) => {
    if (occupied.some(i => i.start <= start && start < i.end)) return 0;
    return (occupied.find(i => i.start > start)?.start ?? 1439) - start;
  };
  return { gaps, available };
}

export function fittingGames(games: readonly PlayableGame[], players: number, minutes: number) {
  return games.flatMap(game => {
    const duration = Math.ceil(estimateGameMinutes(game.id, players));
    return players >= game.minPlayers && players <= game.maxPlayers && duration <= minutes
      ? [{ game, duration }] : [];
  });
}

// A regular, editable game link also works in older planners and calendar exports.
export const scheduledGameLink = (gameId: string) => PRODUCTION_URL + '/games/' + gameId;
export function scheduledGame(description?: string | null) {
  return playableGames.find(game => description?.trim() === scheduledGameLink(game.id));
}
