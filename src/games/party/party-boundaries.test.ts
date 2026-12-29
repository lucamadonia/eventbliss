import { describe, expect, it } from 'vitest';
import { playableGames } from '@/lib/playable-games';
import { createPartySession, migratePartySession } from './session-schema';
import { partyForRoute, sessionForGame } from '../ui/useGamePartySession';

describe('party boundaries', () => {
  const local = createPartySession('home');
  const controller = { ...local, playMode: 'controllers' as const, roomCode: 'ABCDEF' };
  const party = '?party=true';
  const joystick = '?room=ABCDEF&party=true';

  it('only attaches a local party to an explicit shared-phone game', () => {
    expect(sessionForGame(local, party)).toBe(local);
    expect(sessionForGame(local, '')).toBeNull();
    expect(sessionForGame(local, '?room=ABCDEF')).toBeNull();
    expect(sessionForGame(local, joystick)).toBeNull();
    expect(sessionForGame(null, party)).toBeNull();
  });

  it('keeps the active controller room separate from all other games', () => {
    expect(sessionForGame(controller, joystick)).toBe(controller);
    for (const search of ['', party, '?room=ABCDEF', '?party=true&room=ABCXYZ']) {
      expect(sessionForGame(controller, search)).toBeNull();
    }
  });

  it('does not advertise a saved evening code inside a different online room', () => {
    expect(partyForRoute(local, '/party', '')).toBe(local);
    expect(partyForRoute(local, '/games/bomb', party)).toBe(local);
    expect(partyForRoute(local, '/games/bomb', '')).toBeNull();
    expect(partyForRoute(local, '/games/bomb', '?room=ABCDEF')).toBeNull();
    expect(partyForRoute(controller, '/games/bomb', joystick)).toBe(controller);
  });

  const playlist = playableGames.map((game) => game.id);
  it.each(playlist.map((id, index) => [id, index] as const))(
    'retains the active playlist slot on reload of %s',
    (currentGameId, playlistIndex) => {
      const session = {
        ...local,
        playlist,
        playlistIndex,
        currentGameId,
        playlistActive: true,
        playlistMatchIndex: playlistIndex,
      };
      expect(migratePartySession(JSON.parse(JSON.stringify(session)))?.playlistMatchIndex).toBe(
        playlistIndex
      );
      expect(
        migratePartySession({ ...session, playlistMatchIndex: playlistIndex + 1 })?.playlistMatchIndex
      ).toBeUndefined();
      expect(
        migratePartySession({ ...session, playlistMatchIndex: undefined })?.playlistMatchIndex
      ).toBeUndefined();
    }
  );
});
