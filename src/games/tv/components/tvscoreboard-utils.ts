import { tvActiveRing } from '../tv-tokens';

/** Schein einer Ranglisten-Karte — nie undefined, damit kein alter Ring stehen bleibt. */
export function scoreChipShadow(isActive: boolean, isLeader: boolean, color: string): string {
  if (isActive) return String(tvActiveRing(color).boxShadow);
  return isLeader ? `0 0 28px -8px ${color}` : 'none';
}
