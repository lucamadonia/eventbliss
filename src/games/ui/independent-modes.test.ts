import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playableGames } from '@/lib/playable-games';
import { createPartyPlayer, createPartySession } from '../party/session-schema';
import { discussionSeconds, duelModes, duelResult, timedDuel } from '../thisorthat/duel-modes';
import { tabooRoundCount } from '../taboo/taboo-seats';
import { speedFuseRange } from '../bomb/rules';
import { MODE_TIMERS } from '../category/category-rules';
import { clearSnapshot, loadSnapshot, saveSnapshot, snapshotSlot } from './useGameSnapshot';
import { normalizeGameId, resolveGameRules } from './game-rules';

vi.mock('@/hooks/usePartySession', () => ({ getActivePartySession: () => null }));

type Locale = { gameRules: Record<string, Record<string, string>> };
const dictionaries = import.meta.glob<Locale>('../../i18n/locales/*.json', { eager: true, import: 'default' });

describe('help on phone and TV', () => {
  it('covers the shipped locales', () => expect(Object.keys(dictionaries).length).toBeGreaterThanOrEqual(10));

  for (const [file, { gameRules }] of Object.entries(dictionaries)) {
    const translate = (key: string) => {
      const [, id, field] = key.split('.');
      return gameRules[id]?.[field] ?? '';
    };
    it.each(playableGames.map(g => g.id))(file + ' resolves %s without a fallback', id => {
      const rules = resolveGameRules(id, translate);
      expect(rules?.title.trim()).toBeTruthy();
      expect(rules?.steps.filter(s => s.trim()).length).toBeGreaterThanOrEqual(2);
    });
  }
  it.each([['impostor', 'hochstapler'], ['findit', 'wo-ist-was'], ['wordpress', 'drueck-das-wort']])(
    '%s uses the registry rules', (internal, registry) => expect(normalizeGameId(internal)).toBe(normalizeGameId(registry)),
  );
});

describe('independent rules', () => {
  it('offers only complete Taboo cycles for the current number of seats', () => {
    expect(tabooRoundCount(1, 4)).toBe(2);
    expect(tabooRoundCount(4, 5)).toBe(6);
    for (let count = 4; count <= 20; count++) {
      const rounds = tabooRoundCount(1, count);
      expect(rounds).toBe(Math.ceil(count / 2));
      expect(tabooRoundCount(rounds, count)).toBe(rounds);
    }
  });
  it('uses the displayed time for every category mode', () => {
    expect(MODE_TIMERS).toEqual({ classic: 30, rapid: 5, letter: 20 });
  });
  it('keeps a hidden fuse progressive only in speed rounds', () => {
    const hidden = { randomTimer: true, timerMin: 5, timerMax: 10 };
    expect(speedFuseRange({ ...hidden, mode: 'speed' }, 3000)).toEqual({ min: 12000, max: 87000 });
    for (const mode of ['kategorie', 'quiz', 'alle']) {
      expect(speedFuseRange({ ...hidden, mode }, 3000)).toEqual({ min: 15000, max: 90000 });
      expect(speedFuseRange({ ...hidden, mode, randomTimer: false }, 3000)).toEqual({ min: 5000, max: 10000 });
    }
  });
  it('separates debate, classic, chaos and speed', () => {
    expect(Object.keys(duelModes).filter(timedDuel).sort()).toEqual(['chaos', 'speed']);
    expect(duelModes.chaos).toEqual({ seconds: 3, rounds: 25 });
    expect(duelModes.speed.seconds).toBe(5);
    expect(discussionSeconds).toBe(30);
  });
  it('uses whole percentages totalling exactly 100 after every non-empty vote', () => {
    expect(duelResult({})).toMatchObject({ aPct: 0, bPct: 0 });
    for (let total = 1; total <= 12; total++) {
      for (let a = 0; a <= total; a++) {
        const { aPct, bPct, aCount, bCount } = duelResult(Object.fromEntries(
          Array.from({ length: total }, (_, i) => [String(i), i < a ? 'A' : 'B']),
        ));
        expect([aCount, bCount, aPct + bPct]).toEqual([a, total - a, 100]);
      }
    }
  });
});

describe('one interrupted solo match and one local party per game', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['closeenough', 'pixeljagd', 'hitbuzzer', 'pantomime', 'ohrwurm'])('%s keeps rosters and scores isolated', gameId => {
    const players = [createPartyPlayer('a', 'A', 0), createPartyPlayer('b', 'B', 1)];
    const party = { ...createPartySession('one'), players, currentGameId: gameId };
    const solo = snapshotSlot(gameId, null);
    const local = snapshotSlot(gameId, party);
    saveSnapshot(solo, { round: 1 });
    saveSnapshot(local, { round: 7 });
    const connected = snapshotSlot(gameId, party, true);
    expect(loadSnapshot(connected)).toBeNull();
    saveSnapshot(connected, { round: 8 });
    clearSnapshot(connected);
    expect(loadSnapshot(local)).toEqual({ round: 7 });
    expect(loadSnapshot(solo)).toEqual({ round: 1 });
    for (const variant of [{ id: 'two' }, { players: [...players].reverse() }, { createdAt: 0 }, { playlistIndex: 2 }]) {
      expect(loadSnapshot(snapshotSlot(gameId, { ...party, ...variant }))).toBeNull();
    }
    const next = snapshotSlot(gameId, { ...party, id: 'two' });
    saveSnapshot(next, { round: 2 });
    clearSnapshot(local);
    expect(loadSnapshot(next)).toEqual({ round: 2 });
    clearSnapshot(solo);
    expect(loadSnapshot(solo)).toBeNull();
    expect(loadSnapshot(next)).toEqual({ round: 2 });
  });
  it('ignores malformed and expired saves', () => {
    const slot = snapshotSlot('pixeljagd', null);
    store.set('eb.gamesnap.pixeljagd', 'invalid');
    expect(loadSnapshot(slot)).toBeNull();
    saveSnapshot(slot, { round: 2 });
    expect(loadSnapshot(slot, -1)).toBeNull();
    expect(store.size).toBe(0);
  });
});
