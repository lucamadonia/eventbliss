import { useState, useEffect } from "react";
import { useHaptics } from "@/hooks/useHaptics";

export function useIdeaSharing() {
  const haptics = useHaptics();
  const [feedback, setFeedback] = useState<{ value: string; error: boolean } | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(null), feedback.error ? 4200 : 1800);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ value, error: false });
      haptics.success();
    } catch {
      setFeedback({ value, error: true });
    }
  }

  async function share(title: string, text: string) {
    if (sharing) return;
    setSharing(true);
    setFeedback(null);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title, text });
          return;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") return;
        }
      }
      await copy(text);
    } finally {
      setSharing(false);
    }
  }

  return { copy, share, sharing, feedback };
}
