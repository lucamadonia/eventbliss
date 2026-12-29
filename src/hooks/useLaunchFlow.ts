import { useCallback, useState } from "react";

// First launch and subsequent visits share the same intent-based home.
// The optional introduction is a route so back and deep links work normally.
export function useLaunchFlow() {
  const [stage, setStage] = useState<"splash" | "ready">("splash");
  const completeSplash = useCallback(() => setStage("ready"), []);
  return { stage, completeSplash };
}
