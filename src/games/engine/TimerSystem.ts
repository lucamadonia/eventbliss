import { useReducer, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocalGamePaused } from './local-pause';

export function useGameTimer(initialSeconds: number, onExpire: () => void, enabled = true) {
  const locallyPaused = useLocalGamePaused();
  enabled = enabled && !locallyPaused;
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  // A batched reset + start must grant the next player a full first second.
  const [generation, restartInterval] = useReducer((n: number) => n + 1, 0);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  // Verhindert doppeltes Auslösen desselben Nulldurchgangs.
  const expiredRef = useRef(false);

  // Tick. Der State-Updater bleibt bewusst FREI von Seiteneffekten: React darf
  // Updater erneut ausführen, und ein onExpire() darin feuerte dadurch mehrfach
  // (in OHRWURM wurden so zwei beginTurn() geplant → ein Spieler übersprungen).
  // Die Deps hängen außerdem nicht mehr an timeLeft — sonst wurde das Intervall
  // jede Sekunde abgerissen und neu gesetzt, was die Uhr driften ließ.
  useEffect(() => {
    if (!isRunning || !enabled) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, enabled, generation]);

  // Ablauf als eigener Effekt — garantiert genau einmal pro Nulldurchgang.
  useEffect(() => {
    if (timeLeft > 0) { expiredRef.current = false; return; }
    if (!enabled || !isRunning || expiredRef.current) return;
    expiredRef.current = true;
    setIsRunning(false);
    onExpireRef.current();
  }, [timeLeft, isRunning, enabled]);

  const start = useCallback(() => setIsRunning(true), []);
  const pause = useCallback(() => setIsRunning(false), []);
  const reset = useCallback((seconds?: number) => {
    expiredRef.current = false;
    restartInterval();
    setTimeLeft(seconds ?? initialSeconds);
    setIsRunning(false);
  }, [initialSeconds]);

  const percentLeft = initialSeconds > 0 ? (timeLeft / initialSeconds) * 100 : 0;

  // Stabile Referenz: vorher erzeugte JEDER Render des aufrufenden Spiels ein
  // neues Objekt, was alle useCallback/useEffect mit `timer` in den Deps unnötig
  // invalidierte. Jetzt ändert es sich nur noch mit dem Timer-Zustand selbst.
  return useMemo(
    () => ({ timeLeft, isRunning, start, pause, reset, percentLeft }),
    [timeLeft, isRunning, start, pause, reset, percentLeft],
  );
}

// NOTE: BombGame has its own useBombTimer (different signature/semantics) in
// src/games/bomb/BombGame.tsx. The unused engine variant was removed so the
// two can't be confused.

/** A one-shot deadline that excludes time spent disconnected. */
export function usePausableTimeout(callback: () => void, delayMs: number | null, enabled = true) {
  const locallyPaused = useLocalGamePaused();
  enabled = enabled && !locallyPaused;
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const remainingRef = useRef(delayMs);
  useEffect(() => { remainingRef.current = delayMs; }, [delayMs]);
  useEffect(() => {
    if (!enabled || delayMs === null || remainingRef.current === null) return;
    const started = performance.now();
    const timeout = setTimeout(() => { remainingRef.current = 0; callbackRef.current(); }, remainingRef.current);
    return () => {
      clearTimeout(timeout);
      remainingRef.current = Math.max(0, (remainingRef.current ?? 0) - (performance.now() - started));
    };
  }, [delayMs, enabled]);
}
