/**
 * The host owns the deadline. Animation frames can stop while a browser tab
 * is obscured, even while the other phones keep passing the bomb.
 * Keep visual updates light and always measure elapsed time from the clock.
 */
export function runFuse(
  durationMs: number,
  elapsedMs: number,
  update: (progress: number) => void,
  explode: () => void
) {
  const started = performance.now();
  const elapsed = () => elapsedMs + performance.now() - started;
  let timeout: ReturnType<typeof setTimeout>;
  const tick = () => {
    const spent = elapsed();
    if (spent >= durationMs) {
      update(1);
      explode();
      return;
    }
    update(spent / durationMs);
    timeout = setTimeout(tick, Math.min(40, Math.ceil(durationMs - spent)));
  };
  tick();
  return () => {
    clearTimeout(timeout);
    return elapsed();
  };
}
