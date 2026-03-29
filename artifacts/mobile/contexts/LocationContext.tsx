import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import * as Location from "expo-location";
import { Alert, AppState, Platform } from "react-native";
import type { Client } from "@/lib/types";
import { useClients } from "@/contexts/ClientsContext";

const PROXIMITY_METERS = 45.72;
const DISTANCE_FILTER_METERS = 30;
const COOLDOWN_MS = 5 * 60 * 1000;

interface LocationContextValue {
  hasPermission: boolean | null;
  userLocation: Location.LocationObjectCoords | null;
  nearbyClient: Client | null;
  requestPermission: () => Promise<boolean>;
  dismissNearbyClient: () => void;
  isMonitoring: boolean;
}

const LocationContext = createContext<LocationContextValue | null>(null);

function getDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { clients } = useClients();
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [userLocation, setUserLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [nearbyClient, setNearbyClient] = useState<Client | null>(null);
  const [isMonitoring, setIsMonitoring] = useState(false);

  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const dismissedRef = useRef<Map<string, number>>(new Map());
  const appStateRef = useRef(AppState.currentState);

  const checkProximity = useCallback(
    (coords: Location.LocationObjectCoords) => {
      const now = Date.now();
      let closestClient: Client | null = null;
      let closestDistance = Infinity;

      for (const client of clients) {
        if (client.latitude == null || client.longitude == null) continue;

        const distance = getDistanceMeters(
          coords.latitude,
          coords.longitude,
          client.latitude,
          client.longitude
        );

        if (distance <= PROXIMITY_METERS && distance < closestDistance) {
          const lastDismissed = dismissedRef.current.get(client.id);
          if (lastDismissed && now - lastDismissed < COOLDOWN_MS) continue;
          closestClient = client;
          closestDistance = distance;
        }
      }

      setNearbyClient(closestClient);
    },
    [clients]
  );

  const hasGeocodedClients = clients.some(
    (c) => c.latitude != null && c.longitude != null
  );

  const startWatching = useCallback(async () => {
    if (watchRef.current) return;
    if (!hasGeocodedClients) return;

    try {
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: DISTANCE_FILTER_METERS,
          timeInterval: Platform.OS === "android" ? 15000 : undefined,
        },
        (location) => {
          setUserLocation(location.coords);
          checkProximity(location.coords);
        }
      );
      watchRef.current = sub;
      setIsMonitoring(true);
    } catch {}
  }, [checkProximity]);

  const stopWatching = useCallback(() => {
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }
    setIsMonitoring(false);
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      const granted = status === "granted";
      setHasPermission(granted);
      if (granted) {
        startWatching();
      }
      return granted;
    } catch {
      setHasPermission(false);
      return false;
    }
  }, [startWatching]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      const granted = status === "granted";
      setHasPermission(granted);
      if (granted) {
        startWatching();
      }
    })();

    return () => {
      stopWatching();
    };
  }, [startWatching, stopWatching]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === "active") {
        if (hasPermission) startWatching();
      } else if (nextState === "background") {
        stopWatching();
      }
      appStateRef.current = nextState;
    });
    return () => subscription.remove();
  }, [hasPermission, startWatching, stopWatching]);

  useEffect(() => {
    if (userLocation && clients.length > 0) {
      checkProximity(userLocation);
    }
  }, [clients, userLocation, checkProximity]);

  const dismissNearbyClient = useCallback(() => {
    if (nearbyClient) {
      dismissedRef.current.set(nearbyClient.id, Date.now());
    }
    setNearbyClient(null);
  }, [nearbyClient]);

  return (
    <LocationContext.Provider
      value={{
        hasPermission,
        userLocation,
        nearbyClient,
        requestPermission,
        dismissNearbyClient,
        isMonitoring,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used within LocationProvider");
  return ctx;
}
