import { useEventCallback } from "@/hooks/useEventCallback";
import { useEffect, useRef } from 'react';
import type { OnlineGameProps } from '../multiplayer/OnlineGameTypes';
import { acceptOnlineAction } from './online-action';
import { localGuestIds } from '../ui/guest-handover';
import { hostActor } from './host-actor';
import { reportLateIntent } from './late-intent';
import { privateRecipients } from '../multiplayer/private-recipients';

/** `answer`: a vote/guess/choice that closes with its turn — a late one gets the „zu spät“ notice (F12). */
type Action = { allow: (sender: string, args: unknown[]) => boolean; run: (...args: unknown[]) => void; answer?: boolean };

/** All mutations run on the host; clients submit intent against a turn token. */
export function useOnlineAuthority(online: OnlineGameProps | undefined, game: string, token: string,
  actions: Record<string, Action>) {
  const current = useRef({ online, token, actions });
  current.current = { online, token, actions };
  const executing = useRef(false);
  const sequence = useRef(0);
  const instance = useRef<string | null>(null);
  if (!instance.current) instance.current = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const seen = useRef(new Map<string, number>());
  const busy = useRef(false);
  const consumed = useRef(new Set<string>());
  const consumedToken = useRef(token);
  const repeatable = (action: string) => ['chooseBet', 'rerollCurrent', 'toggleAnswer'].includes(action);
  const used = (sender: string, action: string) => {
    if (consumedToken.current !== current.current.token) {
      consumed.current.clear();
      consumedToken.current = current.current.token;
    }
    return !repeatable(action) && consumed.current.has(`${sender}:${action}`);
  };
  const claim = (sender: string, action: string) => {
    if (used(sender, action)) return false;
    if (!repeatable(action)) consumed.current.add(`${sender}:${action}`);
    return true;
  };
  /** Seat the host device acts for right now (own seat or a 🔁 guest): read it in `run` instead of myPlayerId. */
  const seat = useRef<string | null>(null);
  const subscribeActions = useEventCallback(() => {
    if (!online?.isHost) return;
    return online.onBroadcast(`${game}-action`, (data) => {
      const sender = data.__senderId;
      const action = current.current.actions[data.action as string];
      const args = Array.isArray(data.args) ? data.args : [];
      if (current.current.online?.isConnected === false) return;
      // An intent for an earlier turn (token already moved on) arrived too late: drop it, but visibly (F12).
      if (action && reportLateIntent(online, data, current.current.token, !!action.answer)) return;
      if (!action || busy.current || !acceptOnlineAction(data, current.current.token,
          [...online.players.map(p => p.id), ...(online.hostPlayerId ? [online.hostPlayerId] : [])], seen.current, (id) => action.allow(id, args))) return;
      if (!claim(sender as string, data.action as string)) return;
      busy.current = true;
      executing.current = true;
      try { action.run(...args); } finally {
        executing.current = false;
        queueMicrotask(() => { busy.current = false; });
      }
    });
  });
  useEffect(() => subscribeActions(), [online?.isHost, online?.onBroadcast, game, online?.players, subscribeActions]);
  return Object.assign((action: string, args: unknown[] = []) => {
    const state = current.current;
    if (!state.online || executing.current) return false;
    if (state.online.isConnected === false) return true;
    const rule = state.actions[action];
    if (!rule) return true;
    // The host device acts for its own seat AND its 🔁 guests (same rule as canAct): the first of them
    // the rule allows that has not used this action this turn — after the host voted, the next tap
    // on the shared phone counts for the guest holding it. Phone seats are validated as before.
    const actor = state.online.isHost
      ? hostActor([state.online.myPlayerId, ...localGuestIds(state.online)], id => rule.allow(id, args), id => used(id, action))
      : rule.allow(state.online.myPlayerId, args) ? state.online.myPlayerId : undefined;
    seat.current = actor ?? null;
    if (!actor) return true;
    if (state.online.isHost) return !claim(actor, action);
    state.online.broadcast(`${game}-action`, { action, args, token: state.token, seq: ++sequence.current, instance: instance.current });
    return true;
  }, { actingSeat: () => seat.current });
}



export function useOnlineSnapshot(online: OnlineGameProps | undefined, event: string,
  snapshot: Record<string, unknown>, receive: (data) => void) {
  const receiveRef = useRef(receive);
  receiveRef.current = receive;
  const serialized = JSON.stringify(snapshot);
  const publishSnapshot = useEventCallback(() => {
    if (online?.isHost) online.broadcast(event, JSON.parse(serialized));
  });
  useEffect(() => publishSnapshot(), [online?.isHost, online?.broadcast, event, serialized, publishSnapshot]);
  const subscribeSnapshot = useEventCallback(() => {
    if (!online || online.isHost) return;
    return online.onBroadcast(event, data => {
      if (data.__senderId !== (online.hostPlayerId ?? online.players.find(p => p.isHost)?.id)) return;
      receiveRef.current(data);
    });
  });
  useEffect(() => subscribeSnapshot(), [online?.isHost, online?.onBroadcast, online?.players, event, subscribeSnapshot]);
}

/** Send only the recipient's permitted view; shared channels never carry secrets. */
export function usePrivateSnapshot(online: OnlineGameProps | undefined, event: string,
  snapshot: Record<string, unknown>, project: (state, recipient: string) => Record<string, unknown>,
  receive: (data) => void) {
  const callbacks = useRef({ project, receive });
  callbacks.current = { project, receive };
  const serialized = JSON.stringify(snapshot);
  const publishPrivateSnapshot = useEventCallback(() => {
    if (!online?.isHost) return;
    const state = JSON.parse(serialized);
    // Own-device seats only: guests' private views stay on this device (handover reveal), never on the wire.
    for (const recipient of privateRecipients(online.players, online.myPlayerId)) online.broadcastTo?.(recipient.id, event, callbacks.current.project(state, recipient.id));
  });
  useEffect(() => publishPrivateSnapshot(), [serialized, online?.isHost, online?.broadcastTo, online?.players, online?.myPlayerId, event, publishPrivateSnapshot]);
  const subscribePrivateSnapshot = useEventCallback(() => {
    if (!online || online.isHost) return;
    return online.onBroadcast(event, data => {
      if (data.__senderId === (online.hostPlayerId ?? online.players.find(p => p.isHost)?.id)) callbacks.current.receive(data);
    });
  });
  useEffect(() => subscribePrivateSnapshot(), [online?.isHost, online?.onBroadcast, online?.players, event, subscribePrivateSnapshot]);
}
