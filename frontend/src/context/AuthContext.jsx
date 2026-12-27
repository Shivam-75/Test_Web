import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, invalidateCache } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dbStatus, setDbStatus] = useState("checking");

  const checkHealth = useCallback(async () => {
    try {
      const data = await api.get("/health");
      setDbStatus(data.database || "unknown");
    } catch {
      setDbStatus("offline");
    }
  }, []);

  // Session verified purely via HttpOnly cookie (1-day expiry) — NO localStorage
  const loadMe = useCallback(async () => {
    try {
      const data = await api.get("/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    loadMe();
  }, [checkHealth, loadMe]);

  const login = async (email, password) => {
    const data = await api.post("/auth/login", { email, password });
    invalidateCache();
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    const data = await api.post("/auth/register", { name, email, password });
    invalidateCache();
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    invalidateCache();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, dbStatus, login, register, logout, refreshUser: loadMe, checkHealth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
