import { afterEach, describe, expect, it, vi } from 'vitest';
import { runFuse } from './fuse-clock';

// Node can expose performance.now on a prototype outside the fake timer clock.
// Simulate monotonic elapsed time with the same clock that drives setTimeout.
function useFuseClock() {
  vi.useFakeTimers();
  const start = Date.now();
  vi.stubGlobal('performance', { now: () => Date.now() - start });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('host bomb deadline', () => {
  it('explodes once even if the host browser never paints a frame', () => {
    useFuseClock();
    vi.stubGlobal('requestAnimationFrame', () => 1);
    const update = vi.fn();
    const explode = vi.fn();
    const stop = runFuse(5025, 0, update, explode);
    vi.advanceTimersByTime(5024);
    expect(explode).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(update).toHaveBeenLastCalledWith(1);
    expect(explode).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60000);
    expect(explode).toHaveBeenCalledTimes(1);
    stop();
  });

  it('pauses during disconnection and resumes with exactly the remaining time', () => {
    useFuseClock();
    const explode = vi.fn();
    const stop = runFuse(8000, 0, vi.fn(), explode);
    vi.advanceTimersByTime(3253);
    const elapsed = stop();
    expect(elapsed).toBe(3253);
    vi.advanceTimersByTime(20000);
    const cancel = runFuse(8000, elapsed, vi.fn(), explode);
    vi.advanceTimersByTime(4746);
    expect(explode).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(explode).toHaveBeenCalledTimes(1);
    cancel();
  });

  it('cancels the deadline when leaving a game', () => {
    useFuseClock();
    const explode = vi.fn();
    const stop = runFuse(5000, 0, vi.fn(), explode);
    stop();
    vi.advanceTimersByTime(15000);
    expect(explode).not.toHaveBeenCalled();
  });
});
