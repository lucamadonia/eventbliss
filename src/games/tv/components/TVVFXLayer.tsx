import { useReducedMotion } from 'framer-motion';

interface TVVFXLayerProps {
  gameState: { game: string; phase: string; [key: string]: unknown } | null;
}

/** Keep the question unobscured. Only a phase change or a new final second
 * restarts the edge light. Results have their own celebration on the stage. */
export default function TVVFXLayer({ gameState }: TVVFXLayerProps) {
  const reduced = useReducedMotion();
  if (!gameState) return null;
  const { phase, timeLeft } = gameState;
  const seconds = typeof timeLeft === 'number' ? Math.ceil(timeLeft) : 0;
  const urgent = seconds > 0 && seconds <= 5;
  const accent = urgent ? '#ff495d' : phase === 'reveal' ? '#4bf6cd'
    : phase === 'voting' || phase === 'roundEnd' ? '#be84ff' : null;
  if (!accent || (reduced && !urgent)) return null;
  return <div key={urgent ? seconds : phase} aria-hidden className="tv-edge-cue"
    style={{ background: `radial-gradient(ellipse at center, transparent 56%, ${accent}55)` }} />;
}
