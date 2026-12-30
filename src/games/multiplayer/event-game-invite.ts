import type { TFunction } from 'i18next';
import { playableGames } from '@/lib/playable-games';
import type { GameRoom } from './room-types';

export const IOS_STORE = 'https://apps.apple.com/app/eventbliss/id6761774268';
export const ANDROID_STORE = 'https://play.google.com/store/apps/details?id=app.eventbliss';

// Host-only context. Never put event metadata, the guest list or event access
// credentials in room.settings (broadcast to all devices) or in the URL.
interface EventRound {
  eventId: string;
  dashboardPath: string;
  organizer: string;
  name: string;
  date: string | null;
  note: string;
  roomCode: string;
  sessionId: string;
}

let active: EventRound | undefined;

export function rememberEventRound(round: EventRound) {
  active = round;
}

export function eventRoundFor(room: GameRoom | null, organizer?: string) {
  return active && room && room.status === 'lobby' && !room.settings.controllerParty
    && active.organizer === organizer && active.roomCode === room.roomCode
    && active.sessionId === room.sessionId ? active : undefined;
}

// Returning to the event that owns the open invitation is still part of the lobby.
export function backAtHostingEvent(room: GameRoom | null, path: string) {
  return !!active && active.dashboardPath === path && !!eventRoundFor(room, active.organizer);
}

export function plannedGames(room: GameRoom) {
  const selected = room.settings.selectedGameIds;
  const ids = new Set([room.gameId, ...(Array.isArray(selected) ? selected : [])]);
  return Array.from(ids).flatMap(id => playableGames.find(game => game.id === id) ?? []);
}

export function eventGameMessage(round: EventRound, room: GameRoom, origin: string, t: TFunction, locale: string) {
  const day = round.date?.slice(0, 10);
  const date = day && new Date(day + 'T00:00:00Z');
  const when = date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date)
    : '';
  const games = plannedGames(room).map(game => t(game.nameKey)).join(' · ');
  const join = origin + '/games?room=' + room.roomCode;
  return [
    '🎉 ' + [round.name.replace(/[\r\n]+/g, ' ').trim(), when].filter(Boolean).join(' · '),
    t('eventGame.plan', { games }),
    round.note.trim(),
    [t('eventGame.join', { code: room.roomCode }), join].join('\n'),
    [t('eventGame.download'), 'iOS · ' + IOS_STORE, 'Android · ' + ANDROID_STORE].join('\n'),
  ].filter(Boolean).join('\n\n');
}
