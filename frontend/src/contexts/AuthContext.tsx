import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { UserResponse } from "../lib/api-types";
import { apiClient } from "../lib/api-client";

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  login: (token: string, user: UserResponse) => void;
  setUser: (user: UserResponse | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("access_token"));
  const [user, setUser] = useState<UserResponse | null>(() => {
    try {
      const raw = localStorage.getItem("current_user");
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });

  const login = (t: string, u: UserResponse) => {
    localStorage.setItem("access_token", t);
    localStorage.setItem("current_user", JSON.stringify(u));
    setToken(t);
    setUser(u);
  };

  const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("current_user");
    setToken(null);
    setUser(null);
  };

  const updateUser = (nextUser: UserResponse | null) => {
    if (nextUser) {
      localStorage.setItem("current_user", JSON.stringify(nextUser));
    } else {
      localStorage.removeItem("current_user");
    }
    setUser(nextUser);
  };

  const refreshUser = async () => {
    if (!localStorage.getItem("access_token")) return;
    try {
      const { data } = await apiClient.get<UserResponse>("/users/me");
      updateUser(data);
    } catch {
      // 401 is handled globally by apiClient
    }
  };

  useEffect(() => {
    if (token) {
      refreshUser();
    }
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, login, setUser: updateUser, refreshUser, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
