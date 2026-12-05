import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";

export type AionUser = { id: string; email: string; name: string; role?: "CEO" | "Reviewer" };
type AuthContextValue = {
  user: AionUser | null;
  isLoading: boolean;
  setupRequired: boolean;
  login: (email: string, password: string) => Promise<void>;
  setup: (name: string, email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function authRequest(path: string, body?: any) {
  const response = await fetch(`/api/auth/${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error?.message || "Authentication failed.");
  return result;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);

  const refresh = async () => {
    const status = await authRequest("status");
    setSetupRequired(Boolean(status.setupRequired));
    try {
      const current = await authRequest("me");
      setUser(current.user ?? null);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(async () => {
        await refresh();
      })
      .catch(() => {
        if (alive) setUser(null);
      })
      .finally(() => {
        if (alive) setIsLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLoading,
    setupRequired,
    login: async (email, password) => {
      const result = await authRequest("login", { email, password });
      setUser(result.user);
      setSetupRequired(false);
    },
    setup: async (name, email, password) => {
      const result = await authRequest("setup", { name, email, password });
      setUser(result.user);
      setSetupRequired(false);
    },
    register: async (name, email, password) => {
      const result = await authRequest("register", { name, email, password });
      setUser(result.user);
      setSetupRequired(false);
    },
    logout: async () => {
      await authRequest("logout", {});
      setUser(null);
    },
  }), [user, isLoading, setupRequired]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is missing.");
  return value;
}
