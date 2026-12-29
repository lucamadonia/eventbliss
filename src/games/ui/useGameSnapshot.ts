/**
 * useGameSnapshot — Spielstand über Navigation hinweg retten.
 *
 * Warum: Spiele halten ihren kompletten Zustand in lokalem `useState` und
 * hängen an einer Route. Jeder Pfadwechsel (nativer Zurück-Button, Hardware-
 * Taste, Browser-Zurück, ein eingehender Deep-Link) unmountet die Komponente —
 * und damit war die ganze Partie weg. Der Zurück-Guard (`src/lib/back-guard.ts`)
 * fängt die häufigsten Fälle ab, aber nicht alle; dieses Modul ist das Netz
 * darunter.
 *
 * Bewusst KEIN React-State: das hier ist reine Ablage. Die Spiele entscheiden
 * selbst, wann sie schreiben, lesen und löschen.
 *
 * Muster übernommen von `src/hooks/usePartySession.ts` (localStorage + Lazy-
 * Init) und `src/games/multiplayer/useGameRoom.ts` (TTL, damit ein vergessener
 * Stand von gestern nicht plötzlich wieder auftaucht).
 */

import { useState } from 'react';
import { useGamePartySession } from './useGamePartySession';
import type { PartySession } from '../party/session-schema';

const PREFIX = "eb.gamesnap.";
const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000; // 2h — wie getSavedRoom()
const SCHEMA_VERSION = 1;

interface Envelope<T> {
  v: number;
  scope?: string;
  at: number;
  data: T;
}

export type SnapshotSlot = { gameId: string; scope?: string; disabled?: boolean };

/** Retain one interrupted standalone game and one local party per title. */
export function snapshotSlot(gameId: string, party: PartySession | null, online = false): SnapshotSlot {
  // Even a room's exit or replay action must leave the interrupted offline game intact.
  if (online) return { gameId, disabled: true };
  if (!party?.isActive || party.playMode === 'controllers' || party.currentGameId !== gameId) return { gameId };
  const scope = JSON.stringify([party.id, party.createdAt, party.playlistIndex, party.gameHistory.length,
    party.players.map(p => [p.id, p.name])]);
  return { gameId, scope };
}

/** A result can advance the playlist before React unmounts. Clear only the original slot. */
export function useSnapshotSlot(gameId: string, online = false) {
  const session = useGamePartySession();
  return useState(() => snapshotSlot(gameId, session, online))[0];
}

function keyFor(slot: SnapshotSlot): string {
  return PREFIX + (slot.scope ? 'party.' : '') + slot.gameId;
}

/** Speichert den Stand. Fehler (privater Modus, volles Quota) sind egal. */
export function saveSnapshot<T>(slot: SnapshotSlot, data: T): void {
  if (slot.disabled) return;
  try {
    const env: Envelope<T> = { v: SCHEMA_VERSION, scope: slot.scope, at: Date.now(), data };
    localStorage.setItem(keyFor(slot), JSON.stringify(env));
  } catch {
    // Persistenz ist ein Komfortgewinn, kein Muss — nie das Spiel daran hindern.
  }
}

/**
 * Liest den Stand zurück. Gibt `null`, wenn nichts da ist, der Eintrag zu alt
 * ist oder aus einer älteren Schemaversion stammt (dann wird er entsorgt).
 */
export function loadSnapshot<T>(slot: SnapshotSlot, ttlMs = DEFAULT_TTL_MS): T | null {
  if (slot.disabled) return null;
  try {
    const raw = localStorage.getItem(keyFor(slot));
    if (!raw) return null;
    const env = JSON.parse(raw) as Envelope<T>;
    if (env?.v !== SCHEMA_VERSION || typeof env.at !== "number") {
      clearSnapshot(slot);
      return null;
    }
    if (env.scope !== slot.scope) return null;
    if (Date.now() - env.at > ttlMs) {
      clearSnapshot(slot);
      return null;
    }
    return env.data ?? null;
  } catch {
    clearSnapshot(slot);
    return null;
  }
}

/** Löschen — beim Spielende, Neustart und bewussten Verlassen aufrufen. */
export function clearSnapshot(slot: SnapshotSlot): void {
  if (slot.disabled) return;
  try {
    const key = keyFor(slot);
    if (slot.scope) {
      const current = localStorage.getItem(key);
      if (current && (JSON.parse(current) as Envelope<unknown>)?.scope !== slot.scope) return;
    }
    localStorage.removeItem(key);
  } catch {
    // s.o.
  }
}
