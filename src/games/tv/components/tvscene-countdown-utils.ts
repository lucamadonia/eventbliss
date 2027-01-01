import { type Scene } from '@/games/party/scene-schedule';

/** Prueft eine Szene von der Leitung (tv-state / game-start). */
export function parseWireScene(value: unknown): Scene | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.sceneId !== 'string' || !raw.sceneId || raw.sceneId.length > 128) return null;
  if (typeof raw.scene !== 'string' || !raw.scene) return null;
  if (typeof raw.startsAt !== 'number' || !Number.isFinite(raw.startsAt)) return null;
  return { sceneId: raw.sceneId, scene: raw.scene, startsAt: raw.startsAt, ...(raw.data !== undefined ? { data: raw.data } : {}) };
}
