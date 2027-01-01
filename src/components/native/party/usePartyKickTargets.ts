import { usePartySession } from '@/hooks/usePartySession';
import { useGameRoom } from '@/games/multiplayer/useGameRoom';
import type { KickMode } from '@/games/party/controller-api';
import { kickControllerPlayer, ownMember, useControllerParty } from '@/games/party/controller-session';
import { type KickTarget } from './KickPlayerSheet';
import { scheduleKick } from './kick-queue';

interface KickTargets {
  available: boolean;
  mode: 'controller' | 'local';
  players: (KickTarget & { guest: boolean; account: boolean })[];
  playing: boolean;
  participantIds: readonly string[];
  kick: (target: KickTarget, mode: KickMode) => void;
}

/**
 * Who the Host may remove right now. Joystick party: every seat except the
 * Host's own, through the server. One-phone party: local players, as long as
 * two remain (the session refuses fewer).
 */
export function usePartyKickTargets(): KickTargets {
  const controller = useControllerParty();
  const room = useGameRoom();
  const local = usePartySession();
  const data = controller.data;
  if (data && ownMember(data)?.is_host) {
    return {
      available: data.party.status !== 'finished',
      mode: 'controller',
      players: data.members.filter(m => !m.banned && !m.is_host)
        .map(m => ({ id: m.player_id, name: m.name, avatar: m.avatar, color: m.color, guest: m.controlled_by != null, account: m.user_id != null })),
      playing: data.party.status === 'playing',
      participantIds: room.room?.participantIds ?? [],
      kick: (target, mode) => scheduleKick(target.id, target.name, () => kickControllerPlayer(target.id, mode)),
    };
  }
  const session = local.session;
  const players = session && session.playMode !== 'controllers' ? session.players : [];
  return {
    available: players.length > 0,
    mode: 'local',
    players: players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, guest: true, account: false })),
    playing: false,
    participantIds: [],
    kick: target => scheduleKick(target.id, target.name, () => local.removePlayer(target.id)),
  };
}

export { type KickTargets };
