import { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { getActivePartySession, subscribePartySession } from '@/hooks/usePartySession';
import type { PartySession } from '../party/session-schema';

/** A saved party can coexist with a standalone game or a separate online room. */
export function sessionForGame(session: PartySession | null, search: string) {
  if (!session) return null;
  const query = new URLSearchParams(search);
  if (query.get('party') !== 'true') return null;
  const room = query.get('room');
  if (session.playMode === 'controllers') {
    return room && room === session.roomCode ? session : null;
  }
  return room ? null : session;
}

/** Keep the party TV paired through its own games, never through an unrelated room. */
export function partyForRoute(session: PartySession | null, pathname: string, search: string) {
  if (!session?.isActive) return null;
  if (pathname.startsWith('/games/') || (pathname === '/games' && search)) {
    return sessionForGame(session, search);
  }
  return session;
}

const noParty = () => null;

export function useGamePartySession() {
  const { search } = useLocation();
  const session = useSyncExternalStore(subscribePartySession, getActivePartySession, noParty);
  return sessionForGame(session, search);
}
