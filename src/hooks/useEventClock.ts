import { useEffect, useState } from "react";

/** Update on minute boundaries and resume immediately after foregrounding. */
export function useEventClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number;
    const sync = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const timestamp = Date.now();
      setNow(timestamp);
      timer = window.setTimeout(sync, 60_000 - (timestamp % 60_000));
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return now;
}
