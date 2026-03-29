import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import * as Location from "expo-location";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Client } from "@/lib/types";
import { useClients } from "@/contexts/ClientsContext";

const PROXIMITY_METERS = 45.72;
const DISTANCE_FILTER_METERS = 30;
const COOLDOWN_MS = 5 * 60 * 1000;
const AUTO_STOP_DISTANCE_METERS = 152.4;
const AUTO_STOP_SETTING_KEY = "@auto_stop_geofence";

interface LocationContextValue {
  hasPermission: boolean | null;
  userLocation: Location.LocationObjectCoords | null;
  nearbyClient: Client | null;
  requestPermission: () => Promise<boolean>;
  dismissNearbyClient: () => void;
  isMonitoring: boolean;
  autoStopOnDistance: boolean;
  setAutoStopOnDistance: (enabled: boolean) => void;
  geofenceTriggered: "running" | "paused" | false;
  clearGeofenceTriggered: () => void;
  setActiveTimerClient: (client: Client | null, running: boolean, paused: boolean) => void;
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
  const [autoStopOnDistance, setAutoStopOnDistanceState] = useState(false);
  const [geofenceTriggered, setGeofenceTriggered] = useState<"running" | "paused" | false>(false);

  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const dismissedRef = useRef<Map<string, number>>(new Map());
  const appStateRef = useRef(AppState.currentState);
  const autoStopRef = useRef(false);
  const activeClientRef = useRef<Client | null>(null);
  const timerRunningRef = useRef(false);
  const geofenceFiredRef = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(AUTO_STOP_SETTING_KEY).then((val) => {
      const enabled = val === "true";
      setAutoStopOnDistanceState(enabled);
      autoStopRef.current = enabled;
    });
  }, []);

  const setAutoStopOnDistance = useCallback((enabled: boolean) => {
    setAutoStopOnDistanceState(enabled);
    autoStopRef.current = enabled;
    AsyncStorage.setItem(AUTO_STOP_SETTING_KEY, enabled ? "true" : "false");
    if (!enabled) {
      setGeofenceTriggered(false);
      geofenceFiredRef.current = false;
    }
  }, []);

  const clearGeofenceTriggered = useCallback(() => {
    setGeofenceTriggered(false);
    geofenceFiredRef.current = false;
  }, []);

  const timerPausedRef = useRef(false);

  const setActiveTimerClient = useCallback((client: Client | null, running: boolean, paused: boolean) => {
    activeClientRef.current = client;
    timerRunningRef.current = running;
    timerPausedRef.current = paused;
    if (!running && !paused) {
      geofenceFiredRef.current = false;
      setGeofenceTriggered(false);
    }
  }, []);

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

      if (
        autoStopRef.current &&
        (timerRunningRef.current || timerPausedRef.current) &&
        !geofenceFiredRef.current &&
        activeClientRef.current
      ) {
        const ac = activeClientRef.current;
        if (ac.latitude != null && ac.longitude != null) {
          const dist = getDistanceMeters(
            coords.latitude,
            coords.longitude,
            ac.latitude,
            ac.longitude
          );
          if (dist > AUTO_STOP_DISTANCE_METERS) {
            geofenceFiredRef.current = true;
            setGeofenceTriggered(timerPausedRef.current ? "paused" : "running");
          }
        }
      }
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
        autoStopOnDistance,
        setAutoStopOnDistance,
        geofenceTriggered,
        clearGeofenceTriggered,
        setActiveTimerClient,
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
