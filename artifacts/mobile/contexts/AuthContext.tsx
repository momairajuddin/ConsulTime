import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, setOnUnauthorized } from "@/lib/api";

interface User {
  id: number;
  email: string;
  subscription_tier: "free" | "monthly" | "yearly";
  subscription_start: string | null;
  subscription_end: string | null;
}

interface SubscriptionInfo {
  tier: string;
  name: string;
  price: number;
  entriesPerMonth: number;
  entriesThisMonth: number;
  canCreateEntry: boolean;
  remainingEntries: number;
  subscriptionStart: string | null;
  subscriptionEnd: string | null;
  isExpired: boolean;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  subscription: SubscriptionInfo | null;
  isNewSignup: boolean;
  clearNewSignup: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  upgradeTier: (tier: "monthly" | "yearly") => Promise<void>;
  cancelSubscription: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  subscription: null,
  isNewSignup: false,
  clearNewSignup: () => {},
  login: async () => {},
  register: async () => {},
  logout: async () => {},
  refreshSubscription: async () => {},
  upgradeTier: async () => {},
  cancelSubscription: async () => {},
});

const AUTH_TOKEN_KEY = "@timetracker_auth_token";
const AUTH_USER_KEY = "@timetracker_auth_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [isNewSignup, setIsNewSignup] = useState(false);

  const clearNewSignup = useCallback(() => {
    setIsNewSignup(false);
  }, []);

  const clearAuth = useCallback(async () => {
    await Promise.all([
      AsyncStorage.removeItem(AUTH_TOKEN_KEY),
      AsyncStorage.removeItem(AUTH_USER_KEY),
    ]);
    setToken(null);
    setUser(null);
    setSubscription(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      clearAuth();
    });
  }, [clearAuth]);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const refreshSubscription = useCallback(async () => {
    try {
      const data = await apiRequest("/subscription");
      setSubscription(data.subscription);
    } catch (e) {
      console.error("[AUTH] Failed to fetch subscription:", e);
    }
  }, []);

  const loadStoredAuth = async () => {
    try {
      const [storedToken, storedUser] = await Promise.all([
        AsyncStorage.getItem(AUTH_TOKEN_KEY),
        AsyncStorage.getItem(AUTH_USER_KEY),
      ]);
      if (storedToken && storedUser) {
        try {
          const data = await apiRequest("/auth/me", {
            method: "GET",
            headers: { Authorization: `Bearer ${storedToken}` },
          });
          setToken(storedToken);
          setUser(data.user);
        } catch {
          await Promise.all([
            AsyncStorage.removeItem(AUTH_TOKEN_KEY),
            AsyncStorage.removeItem(AUTH_USER_KEY),
          ]);
        }
      }
    } catch (e) {
      console.error("[AUTH] Failed to load stored auth:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user && token) {
      refreshSubscription();
    }
  }, [user, token, refreshSubscription]);

  const saveAuth = async (newToken: string, newUser: User) => {
    await Promise.all([
      AsyncStorage.setItem(AUTH_TOKEN_KEY, newToken),
      AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(newUser)),
    ]);
    setToken(newToken);
    setUser(newUser);
  };

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await saveAuth(data.token, data.user);
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setIsNewSignup(true);
    await saveAuth(data.token, data.user);
  }, []);

  const upgradeTier = useCallback(async (tier: "monthly" | "yearly") => {
    const data = await apiRequest("/subscription/upgrade", {
      method: "POST",
      body: JSON.stringify({ tier }),
    });
    if (data.success) {
      await refreshSubscription();
      const meData = await apiRequest("/auth/me");
      if (meData.user) {
        setUser(meData.user);
        await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(meData.user));
      }
    }
  }, [refreshSubscription]);

  const cancelSubscription = useCallback(async () => {
    const data = await apiRequest("/subscription/cancel", {
      method: "POST",
    });
    if (data.success) {
      await refreshSubscription();
      const meData = await apiRequest("/auth/me");
      if (meData.user) {
        setUser(meData.user);
        await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(meData.user));
      }
    }
  }, [refreshSubscription]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user && !!token,
        subscription,
        isNewSignup,
        clearNewSignup,
        login,
        register,
        logout: clearAuth,
        refreshSubscription,
        upgradeTier,
        cancelSubscription,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
