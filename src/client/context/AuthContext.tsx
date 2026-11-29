import { offlineCapableFetch } from "../utils/sync";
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
  logout: () => void;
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
  }, [token]);

  const login = useCallback(async (req: LoginRequest) => {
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

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("attendease_user");
    localStorage.removeItem("attendease_token");
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!user && !!token,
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
