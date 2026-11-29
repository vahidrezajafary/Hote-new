import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useStore } from "./store";
import { apiLogin } from "./api.functions";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import type { User } from "./seed";

// Passwords are checked on the server; the browser only keeps a signed session token.
type Ctx = { user: User | null; ready: boolean; login: (u: string, p: string) => Promise<(User & { installer?: boolean }) | null>; logout: () => Promise<void> };
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const loginFn=useServerFn(apiLogin);
  const { me, ready, setSession } = useStore();
  const login = useCallback(async (u: string, p: string) => {
    const r = await loginFn({ data: { username: u, password: p } });
    if (!r) return null;
    const {error}=await supabase.auth.setSession({access_token:r.token,refresh_token:r.refreshToken});if(error)return null;
    setSession(r.token);
    return r.user;
  }, [setSession,loginFn]);
  const logout = useCallback(async () => {for(const storage of [localStorage,sessionStorage])for(const key of Object.keys(storage))if(key.startsWith("ely_cart_")||key==="ely_open_cart"||key==="ely_next")storage.removeItem(key);setSession(null);await supabase.auth.signOut();}, [setSession]);
  return <AuthCtx.Provider value={{ user: me, ready, login, logout }}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth outside provider");
  return c;
}
