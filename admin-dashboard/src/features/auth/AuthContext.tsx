
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { User } from "../../shared/api/types";
import * as authApi from "./api";

interface AuthState { user: User | null; loading: boolean; signIn: (p: string, pw: string) => Promise<void>; signOut: () => Promise<void>; setUser: (u: User) => void; }
const Ctx = createContext<AuthState>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { authApi.restoreSession().then((u) => { setUser(u); setLoading(false); }); }, []);
  useEffect(() => {
    const h = () => setUser(null);
    window.addEventListener("admin:unauthorized", h);
    return () => window.removeEventListener("admin:unauthorized", h);
  }, []);
  return (
    <Ctx.Provider value={{
      user, loading, setUser,
      signIn: async (p, pw) => setUser(await authApi.login(p, pw)),
      signOut: async () => { await authApi.logout(); setUser(null); },
    }}>{children}</Ctx.Provider>
  );
}
