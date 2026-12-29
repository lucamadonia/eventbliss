import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfettiBurst } from '@/components/vfx/ConfettiBurst';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { NativeOverlayPortal } from '@/components/native/NativeOverlayPortal';
import { useTVContext } from '@/contexts/TVBroadcastContext';
import { gameRoomSession } from '@/games/multiplayer/useGameRoom';
import { serverClock } from '@/games/party/scene-clock';
import { sceneLocalTime } from '@/games/party/scene-schedule';
import { useScene } from '@/games/party/useScene';
import { applyPartySceneMessage, getPartyScene, parsePartySceneMessage, sceneGoAt, subscribePartyScene, usePartyScene, type PartyScene } from '@/games/party/party-scene';
import { GameShowCountdown } from '@/games/ui/GameShowCountdown';
import { confettiBurst, partyMotion } from '@/lib/party-motion';

interface Props {
  isHost: boolean;
  /** Called once per scene at its shared moment ("Los!" / round end). */
  onGo: (scene: PartyScene) => void;
}

/**
 * Receives `party-scene` from the Host, shows the synchronized countdown and
 * fires `onGo` at the same server time on every device. The Host also hands
 * the scene to the TV with a clock stamp, so the TV counts along.
 */
export function PartySceneLayer({ isHost, onGo }: Props) {
  const scene = usePartyScene();
  const reduced = !!useReducedMotion();
  // "Los!" is a moment: a short confetti burst on every device at the same time.
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (!celebrate) return;
    const id = setTimeout(() => setCelebrate(false), confettiBurst.durationMs);
    return () => clearTimeout(id);
  }, [celebrate]);
  const tv = useTVContext();
  const tvReadyRef = useRef({ isHost, tv });
  tvReadyRef.current = { isHost, tv };
  const sentStartRef = useRef<string | null>(null);
  const sendStartToTv = useCallback((next: PartyScene | null) => {
    const { isHost: host, tv: broadcast } = tvReadyRef.current;
    if (!host || !broadcast?.isActive || next?.scene !== 'game-start' || sentStartRef.current === next.sceneId) return;
    sentStartRef.current = next.sceneId;
    broadcast.broadcastTV('game-start', { scene: next, serverNow: new Date(serverClock.now()).toISOString() });
  }, []);
  const onGoRef = useRef(onGo);
  onGoRef.current = onGo;

  useEffect(() => gameRoomSession.onBroadcast('party-scene', data => {
    const message = parsePartySceneMessage(data, serverClock.now());
    if (message) applyPartySceneMessage(message);
  }), []);

  // Send while announceScene() emits, before startGame() runs its database work.
  // The render effect remains a fallback if the TV becomes active mid-countdown.
  useEffect(() => subscribePartyScene(() => sendStartToTv(getPartyScene())), [sendStartToTv]);
  useEffect(() => sendStartToTv(scene), [isHost, tv, scene, sendStartToTv]);

  // Round end has no countdown: just switch at the shared moment.
  useScene(scene?.scene === 'round-end' ? scene : null);
  useEffect(() => {
    if (!scene || scene.scene !== 'round-end') return;
    const wait = Math.max(0, sceneLocalTime(sceneGoAt(scene)) - Date.now());
    const id = setTimeout(() => onGoRef.current(scene), wait);
    return () => clearTimeout(id);
  }, [scene]);

  return <NativeOverlayPortal>
    <AnimatePresence>
      {scene?.scene === 'game-start' && <GameStartOverlay key={scene.sceneId} scene={scene} onGo={() => { if (!reduced) setCelebrate(true); onGoRef.current(scene); }} />}
    </AnimatePresence>
    <ConfettiBurst active={celebrate} count={confettiBurst.particles.phone} />
  </NativeOverlayPortal>;
}

function GameStartOverlay({ scene, onGo }: { scene: PartyScene; onGo: () => void }) {
  const reduced = !!useReducedMotion();
  return (
    <motion.div data-testid="party-scene-overlay" data-scene-id={scene.sceneId}
      variants={partyMotion('scrimFade', reduced)} initial="initial" animate="animate" exit="exit"
      className="fixed inset-0 z-[150] bg-[#060810]/90 text-center text-white backdrop-blur-xl">
      <GameShowCountdown scene={scene} onGo={onGo} />
    </motion.div>
  );
}
