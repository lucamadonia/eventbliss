import type { ControllerMember } from '@/games/party/controller-api';

/** Guest seats (🔁) are pickable; phone seats (📱) are only listed. Banned seats never show. */
export function whoAreYouSeats(members: readonly ControllerMember[], ownPlayerId: string | null) {
  const visible = members.filter(m => !m.banned && m.player_id !== ownPlayerId);
  return {
    guests: visible.filter(m => m.controlled_by != null),
    phones: visible.filter(m => m.controlled_by == null),
  };
}
