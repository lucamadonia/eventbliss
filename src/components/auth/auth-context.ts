import { createContext, useContext } from "react";
import { User, Session } from "@supabase/supabase-js";

type PlanType = "free" | "monthly" | "yearly" | "lifetime";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isPremium: boolean;
  planType: PlanType;
  subscriptionLoading: boolean;
  syncSubscription: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Like useAuthContext, but returns undefined instead of throwing when no
 * AuthProvider is mounted (e.g. during HMR edge cases).
 */
export function useOptionalAuthContext() {
  return useContext(AuthContext);
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuthContext must be used within an AuthProvider");
  }
  return context;
}

export { AuthContext, type AuthContextType };
