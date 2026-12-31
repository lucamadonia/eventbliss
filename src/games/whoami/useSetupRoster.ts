import { avatarOrFallback } from '@/games/multiplayer/seat-avatar';
import { useState } from 'react';
import type { useTranslation } from 'react-i18next';
import { useInitialRoster } from '@/games/ui/useInitialRoster';
import { DEFAULT_PLAYER_SENTINEL, PLAYER_COLORS } from './whoami-config';

type T = ReturnType<typeof useTranslation>['t'];

export interface SetupSeat { id: string; name: string; color: string; avatar: string }

/**
 * Spielerliste des Setups. Party-Besetzung uebernehmen: Dieser eigene
 * Setup-Bildschirm kannte frueher nur den Online-Raum — eine laufende Party
 * begann hier mit Platzhaltern statt mit ihren echten Gaesten.
 */
export function useSetupRoster(onlinePlayers: { id: string; name: string; color?: string; avatar?: string }[] | undefined, t: T, min: number, max: number) {
  const isOnline = (onlinePlayers?.length ?? 0) > 0;
  const partyRoster = useInitialRoster({ onlinePlayers, min: 2 });
  const [players, setPlayers] = useState<SetupSeat[]>(() => {
    if (isOnline && onlinePlayers) return onlinePlayers.map((p, i) => ({ id: p.id, name: p.name, color: p.color ?? PLAYER_COLORS[i % PLAYER_COLORS.length], avatar: avatarOrFallback(p.avatar, i) }));
    if (partyRoster) return partyRoster.map((p, i) => ({ id: p.id, name: p.name, color: p.color ?? PLAYER_COLORS[i % PLAYER_COLORS.length], avatar: avatarOrFallback(p.avatar, i) }));
    // Interner Platzhalter 'Du'; PlayerSetup zeigt dafuer die uebersetzte Beschriftung.
    return [
      { id: 'p-1', name: DEFAULT_PLAYER_SENTINEL, color: PLAYER_COLORS[0], avatar: avatarOrFallback(null, 0) },
      { id: 'p-2', name: t('games.whoami.setup.playerN', { n: 2 }), color: PLAYER_COLORS[1], avatar: avatarOrFallback(null, 1) },
    ];
  });
  const seat = (idx: number, name?: string): SetupSeat => ({
    id: `p-${Date.now()}-${idx}`, name: name ?? t('games.whoami.setup.playerN', { n: idx + 1 }),
    color: PLAYER_COLORS[idx % PLAYER_COLORS.length], avatar: avatarOrFallback(null, idx),
  });
  return {
    isOnline, players,
    add: () => { if (!isOnline && players.length < max) setPlayers(prev => [...prev, seat(prev.length)]); },
    remove: (id: string) => { if (!isOnline) setPlayers(prev => prev.length > min ? prev.filter(p => p.id !== id) : prev); },
    rename: (id: string, name: string) => { if (!isOnline) setPlayers(prev => prev.map(p => p.id === id ? { ...p, name } : p)); },
    /** Liste durch importierte Namen ERSETZEN; bis `min` mit erzeugten Namen auffuellen. */
    importNames: (names: string[]) => setPlayers(() => {
      const imported: SetupSeat[] = [];
      for (const n of names) { if (imported.length >= max) break; imported.push(seat(imported.length, n)); }
      while (imported.length < min) imported.push(seat(imported.length));
      return imported;
    }),
  };
}

export { type T };
