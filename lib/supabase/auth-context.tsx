"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "./client";

type AuthState = {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let revision = 0;
    try {
      const client = createClient();
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
        revision++;
        if (active) { setUser(session?.user ?? null); setLoading(false); }
      });
      const refresh = () => {
        const startedAt = revision;
        void client.auth.getUser().then(({ data }) => {
          if (active && revision === startedAt) { setUser(data.user); setLoading(false); }
        }).catch(() => { if (active) setLoading(false); });
      };
      refresh();
      window.addEventListener("focus", refresh);
      return () => {
        active = false;
        subscription.unsubscribe();
        window.removeEventListener("focus", refresh);
      };
    } catch {
      queueMicrotask(() => { if (active) setLoading(false); });
      return () => { active = false; };
    }
  }, []);

  async function signOut() {
    const { error } = await createClient().auth.signOut({ scope: "local" });
    if (error) throw error;
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider 안에서 useAuth를 사용해야 합니다.");
  return context;
}
