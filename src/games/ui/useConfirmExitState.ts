import { useCallback, useEffect, useRef, useState } from "react";
import { holdLocalGame } from '@/games/engine/local-pause';

export function useConfirmExit(onExit: () => void) {
  const [open, setOpen] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => { if (open) return holdLocalGame(); }, [open]);
  const request = useCallback(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }, []);
  const returnFocus = useCallback(() => { if (previousFocus.current?.isConnected) previousFocus.current.focus(); }, []);
  const cancel = useCallback(() => setOpen(false), []);
  const confirm = useCallback(() => {
    setOpen(false);
    onExit();
  }, [onExit]);
  return { open, request, cancel, confirm, dialogProps: { open, onStay: cancel, onLeave: confirm, onReturnFocus: returnFocus } };
}
