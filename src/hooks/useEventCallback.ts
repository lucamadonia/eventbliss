import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Stable listener for external events (timers, room messages and phase changes).
 * The listener always reads the last committed render. Call it only after commit.
 * Keep dependencies that start or stop a subscription in the subscribing effect.
 */
export function useEventCallback<A extends unknown[], R>(callback: (...args: A) => R) {
  const latest = useRef(callback);
  useLayoutEffect(() => { latest.current = callback; }, [callback]);
  return useCallback((...args: A) => latest.current(...args), []);
}
