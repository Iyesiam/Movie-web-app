"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiError, api, UNAUTHORIZED_EVENT } from "@/lib/api";
import { NotHome } from "./NotHome";
import type { User } from "@/lib/types";

type Session = { user: User; tmdbConfigured: boolean; signOut: () => Promise<void> };

const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside <AuthProvider>");
  return session;
}

/**
 * Checks the session before showing the app. Without one it goes to /setup on
 * a fresh install, otherwise to /login, coming back here after signing in.
 */
export function AuthProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<{ user: User; tmdbConfigured: boolean } | null>(null);
  const [away, setAway] = useState(false);

  const leave = useCallback(async () => {
    const status = await api<{ needsSetup: boolean }>("/auth/status").catch(() => ({ needsSetup: false }));
    router.replace(status.needsSetup ? "/setup" : `/login?next=${encodeURIComponent(pathname)}`);
  }, [router, pathname]);

  useEffect(() => {
    api<{ user: User; tmdbConfigured: boolean }>("/auth/me")
      .then(setSession)
      .catch((err) => (err instanceof ApiError && err.status === 403 ? setAway(true) : leave()));
    // checked once when the app opens; later 401s arrive as UNAUTHORIZED_EVENT
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onLost = () => {
      setSession(null);
      leave();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onLost);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onLost);
  }, [leave]);

  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }, [router]);

  if (away) return <NotHome />;
  if (!session) return <>{fallback}</>;
  return <SessionContext.Provider value={{ ...session, signOut }}>{children}</SessionContext.Provider>;
}
