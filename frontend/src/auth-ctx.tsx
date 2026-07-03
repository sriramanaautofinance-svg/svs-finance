import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api } from "./api";

type Role = "owner" | "collector" | null;

type AuthCtx = {
  ready: boolean;
  role: Role;
  username: string | null;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  ready: false,
  role: null,
  username: null,
  refresh: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState<Role>(null);
  const [username, setUsername] = useState<string | null>(null);

  const refresh = async () => {
    const token = await api.getToken();
    if (!token) {
      setRole(null);
      setUsername(null);
      setReady(true);
      return;
    }
    try {
      const me = await api.me();
      setRole(me.role);
      setUsername(me.username);
    } catch {
      await api.clearToken();
      setRole(null);
      setUsername(null);
    } finally {
      setReady(true);
    }
  };

  const logout = async () => {
    await api.clearToken();
    setRole(null);
    setUsername(null);
  };

  useEffect(() => {
    refresh();
  }, []);

  return <Ctx.Provider value={{ ready, role, username, refresh, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
