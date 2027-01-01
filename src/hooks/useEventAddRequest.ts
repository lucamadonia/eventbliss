import { useEffect, useRef } from "react";
import { useEventCallback } from "./useEventCallback";

export interface EventAddRequestProps {
  /** One token per overview action. The parent withdraws it on navigation. */
  addRequest?: number;
  onAddConsumed?: () => void;
}

interface Options extends EventAddRequestProps {
  canAdd: boolean;
  loading: boolean;
  failed: boolean;
  open: () => void;
  close: () => void;
}

/** Consume a shortcut once, including on failure. A later retry or permission
 * change must never revive a dismissed or refused request. */
export function useEventAddRequest({ addRequest, onAddConsumed, canAdd, loading, failed, open, close }: Options) {
  const consumed = useRef<number>();
  const trigger = useRef<HTMLButtonElement>(null);
  const openForm = useEventCallback(open);
  const closeForm = useEventCallback(close);

  useEffect(() => {
    if (!canAdd) closeForm();
  }, [canAdd, closeForm]);

  useEffect(() => {
    if (addRequest === undefined || consumed.current === addRequest) return;
    if (canAdd && !failed && loading) return;
    consumed.current = addRequest;
    if (canAdd && !failed) {
      trigger.current?.focus({ preventScroll: true });
      openForm();
    }
    onAddConsumed?.();
  }, [addRequest, onAddConsumed, canAdd, loading, failed, openForm]);

  // The original shortcut lives in a hidden panel by the time the sheet closes.
  const restoreFocus = (event: Event) => {
    const button = trigger.current;
    if (!button?.getClientRects().length) return;
    event.preventDefault();
    button.focus({ preventScroll: true });
    const panel = button.closest(".event-panel");
    if (panel && button.getBoundingClientRect().top < panel.getBoundingClientRect().top) panel.scrollTop = 0;
  };
  return { trigger, restoreFocus };
}
