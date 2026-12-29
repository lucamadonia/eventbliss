import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock-first: der Hook laeuft als einfache Funktion, Zustand liegt in Slots,
// Effekte laufen synchron, sobald sich ihre Abhaengigkeiten aendern.
const harness = vi.hoisted(() => ({
  slots: [] as unknown[],
  effectDeps: [] as (unknown[] | undefined)[],
  index: 0,
  effectIndex: 0,
  handlers: [] as { topic: string; fn: () => void }[],
  subscriptions: [] as { topic: string; fn: (status: string) => void }[],
  channels: [] as { topic: string; sent: { event: string }[]; removed: boolean }[],
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const index = harness.index++;
    if (!(index in harness.slots)) harness.slots[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [harness.slots[index], (next: unknown) => { harness.slots[index] = next; }];
  },
  useCallback: (callback: unknown) => callback,
  useRef: (initial: unknown) => {
    const index = harness.index++;
    if (!(index in harness.slots)) harness.slots[index] = { current: initial };
    return harness.slots[index];
  },
  useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
    const index = harness.effectIndex++;
    const prev = harness.effectDeps[index];
    const changed = !deps || !prev || deps.some((d, i) => !Object.is(d, prev[i]));
    harness.effectDeps[index] = deps;
    if (changed) fn();
  },
}));
vi.mock('@/integrations/supabase/client', () => {
  const channel = (name: string) => {
    const topic = `realtime:${name}`;
    const existing = harness.channels.find((c) => c.topic === topic && !c.removed);
    const record = existing ?? { topic, sent: [], removed: false };
    if (!existing) harness.channels.push(record);
    const api = {
      topic,
      on: (_type: string, filter: { event: string }, fn: () => void) => {
        if (filter.event === 'tv-ready') harness.handlers.push({ topic, fn });
        return api;
      },
      subscribe: (fn?: (status: string) => void) => { if (fn) harness.subscriptions.push({ topic, fn }); return api; },
      send: (msg: { event: string }) => { record.sent.push(msg); return Promise.resolve('ok'); },
      record,
    };
    return api;
  };
  return {
    supabase: {
      channel,
      getChannels: () => harness.channels.filter((c) => !c.removed),
      removeChannel: (ch: { record: { removed: boolean } }) => { ch.record.removed = true; },
    },
  };
});

import { useTVBroadcast } from './useTVBroadcast';

// This harness intentionally invokes the hook with mocked React primitives.
// eslint-disable-next-line react-hooks/rules-of-hooks
const render = (code?: string) => { harness.index = 0; harness.effectIndex = 0; return useTVBroadcast(code); };
const sentOn = (topic: string) => harness.channels.filter((c) => c.topic === `realtime:${topic}`).flatMap((c) => c.sent.map((m) => m.event));

describe('useTVBroadcast', () => {
  beforeEach(() => {
    harness.slots = [];
    harness.effectDeps = [];
    harness.handlers = [];
    harness.subscriptions = [];
    harness.channels = [];
    try { sessionStorage.clear(); } catch { /* node */ }
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-03T20:00:00Z'));
  });

  it('starts with lastTvReadyAt 0 (never seen a TV)', () => {
    expect(render().lastTvReadyAt).toBe(0);
  });

  it('records the last tv-ready heartbeat and clears it on deactivate', () => {
    render().activate();
    expect(harness.handlers.length).toBeGreaterThan(0);
    harness.handlers[0].fn();
    expect(render().lastTvReadyAt).toBe(Date.parse('2026-10-03T20:00:00Z'));
    vi.advanceTimersByTime(30_000);
    harness.handlers[0].fn();
    expect(render().lastTvReadyAt).toBe(Date.parse('2026-10-03T20:00:30Z'));
    render().deactivate();
    expect(render().lastTvReadyAt).toBe(0);
    vi.useRealTimers();
  });

  /**
   * Echtgeraete-Bug „Warte auf den Host …“ mitten im Spiel: Der Provider haengt
   * an der App-Wurzel und wird VOR der Party montiert. Der Code fror beim ersten
   * Render ein (Zufallscode), die Party wirbt aber mit ihrem eigenen Code — der
   * Fernseher auf /tv/<Partycode> bekam nie ein Paket.
   */
  it('follows the party TV code that appears after mount', () => {
    render().activate();
    const tv = render('PARTY1');
    expect(tv.tvCode).toBe('PARTY1');
    tv.broadcastTV('tv-state', { game: 'impostor', phase: 'discussion' });
    expect(sentOn('tv-room:PARTY1')).toContain('tv-state');
  });

  it('clears the connected indicator when the party switches to a new TV code', () => {
    render().activate();
    harness.handlers[0].fn();
    expect(render().lastTvReadyAt).toBeGreaterThan(0);
    render('PARTY1');
    expect(render('PARTY1').lastTvReadyAt).toBe(0);
  });

  it('replays the first lobby picture once the TV channel is subscribed', () => {
    const tv = render('PARTY1');
    tv.activate();
    tv.broadcastTV('tv-state', { game: 'lobby', phase: 'idle', lobby: { code: 'PARTY1' } });
    harness.subscriptions.find((entry) => entry.topic === 'realtime:tv-room:PARTY1')?.fn('SUBSCRIBED');
    expect(sentOn('tv-room:PARTY1')).toContain('tv-state-sync');
  });

  it('keeps the lobby as the replay picture during a scene-only countdown', () => {
    const tv = render('PARTY1');
    tv.activate();
    tv.broadcastTV('tv-state', { game: 'lobby', phase: 'idle', lobby: { code: 'PARTY1' } });
    tv.broadcastTV('game-start', { scene: { scene: 'countdown' } });
    harness.subscriptions.find((entry) => entry.topic === 'realtime:tv-room:PARTY1')?.fn('SUBSCRIBED');
    const replay = harness.channels.find((entry) => entry.topic === 'realtime:tv-room:PARTY1')?.sent.find((entry) => entry.event === 'tv-state-sync') as { payload?: { game?: string } } | undefined;
    expect(replay?.payload?.game).toBe('lobby');
  });

  it('does not replace the complete TV picture with a partial game-start cue', () => {
    const tv = render('PARTY1');
    tv.activate();
    tv.broadcastTV('tv-state', { game: 'lobby', lobby: { code: 'PARTY1', players: [{ name: 'Anna' }] } });
    tv.broadcastTV('game-start', { game: 'brew', phase: 'playing' });
    harness.handlers.find((entry) => entry.topic === 'realtime:tv-room:PARTY1')?.fn();
    const replay = harness.channels.find((entry) => entry.topic === 'realtime:tv-room:PARTY1')?.sent
      .filter((entry) => entry.event === 'tv-state-sync').pop() as { payload?: { game?: string; lobby?: { players?: unknown[] } } } | undefined;
    expect(replay?.payload?.game).toBe('lobby');
    expect(replay?.payload?.lobby?.players).toHaveLength(1);
  });

  it('keeps showing the paired TV code while a different controller room is running', () => {
    render('TVOLD1').setOnlineRoom('ROOM42');
    const tv = render('TVOLD1');
    expect(tv.tvCode).toBe('TVOLD1');
    expect(tv.displayCode).toBe('TVOLD1');
  });

  it('drops the previous room picture, scores, drawing and presence before a new TV connects', () => {
    render().setOnlineRoom('ROOM11');
    const first = render();
    first.broadcastTV('tv-state', { game: 'quickdraw' });
    first.broadcastTV('tv-leaderboard', { scores: [{ name: 'Anna', score: 3 }] });
    first.broadcastTV('tv-drawing', { x: 1 });
    harness.handlers.find(h => h.topic === 'realtime:tv-room:ROOM11')!.fn();
    expect(render().lastTvReadyAt).toBeGreaterThan(0);
    render().setOnlineRoom('ROOM22');
    expect(render().lastTvReadyAt).toBe(0);
    harness.handlers.find(h => h.topic === 'realtime:tv-room:ROOM22')!.fn();
    expect(sentOn('tv-room:ROOM22')).toEqual([]);
    render().broadcastTV('tv-state', { game: 'bomb' });
    expect(sentOn('tv-room:ROOM22')).toEqual(['tv-state']);
  });

  it('never tears down a room channel it does not own (controller party: party code = room code)', () => {
    // room-session already holds game-room:PARTY1
    harness.channels.push({ topic: 'realtime:game-room:PARTY1', sent: [], removed: false });
    render().activate();
    render('PARTY1');
    render('PARTY1').deactivate();
    expect(harness.channels.find((c) => c.topic === 'realtime:game-room:PARTY1')?.removed).toBe(false);
  });

  it('an online room (GamesHub setOnlineRoom) never opens or removes the game-room channel — room-session owns it', () => {
    // GamesHub mounts BEFORE room-session opened its channel (the dedupe trap).
    const hub = render();
    hub.setOnlineRoom('ROOM42');
    expect(harness.channels.some((c) => c.topic === 'realtime:game-room:ROOM42')).toBe(false);
    // room-session now owns the room channel.
    harness.channels.push({ topic: 'realtime:game-room:ROOM42', sent: [], removed: false });
    hub.broadcastTV('tv-state', { game: 'bomb' });
    expect(sentOn('tv-room:ROOM42')).toContain('tv-state');
    // Leaving GamesHub (setOnlineRoom(null)) must leave room-session's channel alive.
    render().setOnlineRoom(null);
    expect(harness.channels.find((c) => c.topic === 'realtime:game-room:ROOM42')?.removed).toBe(false);
  });
});
