import type { ReactNode } from "react";

// The browser fixtures inject identity through the auth-context module alias.
export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
