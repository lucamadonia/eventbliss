import type { ControllerPartyData } from '@/games/party/controller-api';

/** My own pending takeover (server marks it only for the claimer). */
export const myPendingClaim = (data: ControllerPartyData) => data.members.find(m => m.pending_claim_mine) ?? null;
