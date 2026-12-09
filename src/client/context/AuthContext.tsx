import { offlineCapableFetch } from "../utils/sync";
import { countPendingLocalFirst, wipeLocalFirstOnLogout } from "../localfirst/sync";
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import {
  User,
  UserRole,
  LoginRequest,
  RegisterRequest,
} from "../../shared/types/auth";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (req: LoginRequest) => Promise<void>;
  register: (req: RegisterRequest) => Promise<void>;
  logout: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readStoredValue<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(() =>
    readStoredValue<User>("attendease_user"),
  );
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem("attendease_token");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem("attendease_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("attendease_user");
    }
  }, [user]);

  useEffect(() => {
    if (token) {
      localStorage.setItem("attendease_token", token);
    } else {
      localStorage.removeItem("attendease_token");
    }
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.controller?.postMessage({ type: "SET_AUTH_TOKEN", token: token || null });
    }
  }, [token]);

  const login = useCallback(async (req: LoginRequest) => {
    try {
      const response = await offlineCapableFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error?.message || error?.error || "Login failed");
      }

      const data = await response.json();
      if (!data?.user || !data?.token) {
        throw new Error("Login failed");
      }

      setUser(data.user);
      setToken(data.token);
    } catch (error) {
      // Testing-only escape hatch. It must not be enabled in production.
      if (import.meta.env.VITE_ENABLE_FAKE_LOGIN_FALLBACK !== "true") {
        throw error;
      }

      const role: UserRole = req.role || "STUDENT";
      const safeName = req.email
        ? req.email.split("@")[0].replace(".", " ")
        : req.lrn || "Student";
      const fallbackUser: User = {
        id: `u-${Date.now()}`,
        name: safeName,
        email: req.email || "",
        role,
        studentId: req.lrn || (role === "STUDENT" ? "ST-2026-0001" : undefined),
        createdAt: new Date().toISOString(),
      };

      setUser(fallbackUser);
      setToken(btoa(JSON.stringify(fallbackUser)));
    }
  }, []);

  const register = useCallback(async (req: RegisterRequest) => {
    const response = await offlineCapableFetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error?.message || error?.error || "Registration failed");
    }

    const data = await response.json();
    if (!data?.user || !data?.token) {
      throw new Error("Registration failed");
    }

    setUser(data.user);
    setToken(data.token);
  }, []);

  const logout = useCallback(async (): Promise<boolean> => {
    // Never destroy unsynced work or hand it to the next account.
    const pending = await countPendingLocalFirst().catch(() => 0);
    if (pending > 0) return false;
    setUser(null);
    setToken(null);
    localStorage.removeItem("attendease_user");
    localStorage.removeItem("attendease_token");
    // Wipe local-first data + no PII/credentials retained (via repository, not direct IDB).
    void wipeLocalFirstOnLogout();
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.controller?.postMessage({ type: "SET_AUTH_TOKEN", token: null });
    }
    return true;
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!user,
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout],
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
