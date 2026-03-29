import Constants from "expo-constants";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

function getApiBaseUrl(): string {
  const envUrl = Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl;

  if (Platform.OS === "web") {
    const domain = process.env.EXPO_PUBLIC_DOMAIN;
    if (domain) {
      return `https://${domain}/api`;
    }
    return "/api";
  }

  if (__DEV__) {
    const expoHost = Constants.expoConfig?.hostUri?.split(":")[0];
    if (Platform.OS === "android") {
      return "http://10.0.2.2:8080/api";
    }
    if (expoHost) {
      return `http://${expoHost}:8080/api`;
    }
  }
  return "http://localhost:8080/api";
}

export const API_BASE = getApiBaseUrl();

const AUTH_TOKEN_KEY = "@timetracker_auth_token";

let _onUnauthorized: (() => void) | null = null;

export function setOnUnauthorized(handler: () => void) {
  _onUnauthorized = handler;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${path}`;
  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (response.status === 401 && _onUnauthorized) {
    _onUnauthorized();
    throw new Error("Session expired. Please sign in again.");
  }

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}
