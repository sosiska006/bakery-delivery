import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { LoginResponse } from "../types/api";
import { fixLatin1Utf8 } from "../utils";

const STORAGE_KEY = "bakery_auth";

function readStoredAuth(): LoginResponse | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LoginResponse>;
    if (
      typeof parsed?.token === "string" &&
      (parsed.role === "ADMIN" || parsed.role === "USER") &&
      typeof parsed.name === "string"
    ) {
      return {
        token: parsed.token,
        role: parsed.role,
        name: fixLatin1Utf8(parsed.name),
        customerId: typeof parsed.customerId === "number" ? parsed.customerId : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  user: LoginResponse | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isUser: boolean;
  loginWithSession: (session: LoginResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LoginResponse | null>(() => readStoredAuth());

  const loginWithSession = useCallback((session: LoginResponse) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    setUser(session);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  // Синхронизация входа/выхода между вкладками браузера
  useEffect(() => {
    function onStorage(ev: StorageEvent) {
      if (ev.key === STORAGE_KEY || ev.key === null) {
        setUser(readStoredAuth());
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isAdmin: user?.role === "ADMIN",
        isUser: user?.role === "USER",
        loginWithSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }
  return ctx;
}
