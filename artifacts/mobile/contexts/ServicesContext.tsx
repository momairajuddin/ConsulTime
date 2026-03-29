import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Service } from "@/lib/types";

interface ServicesContextValue {
  services: Service[];
  addService: (name: string, defaultRate: number) => void;
  updateService: (id: string, updates: Partial<Service>) => void;
  deleteService: (id: string) => void;
}

const ServicesContext = createContext<ServicesContextValue | null>(null);
const SERVICES_STORAGE_KEY = "@services";

const DEFAULT_SERVICES: Service[] = [
  { id: "1", name: "Consultation", default_rate: 150, created_at: new Date().toISOString() },
  { id: "2", name: "On-site Visit", default_rate: 175, created_at: new Date().toISOString() },
  { id: "3", name: "Emergency Call", default_rate: 250, created_at: new Date().toISOString() },
];

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const json = await AsyncStorage.getItem(SERVICES_STORAGE_KEY);
        if (json) {
          setServices(JSON.parse(json));
        } else {
          setServices(DEFAULT_SERVICES);
          await AsyncStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(DEFAULT_SERVICES));
        }
      } catch {
        setServices(DEFAULT_SERVICES);
      }
    })();
  }, []);

  const persist = async (updated: Service[]) => {
    try {
      await AsyncStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const addService = useCallback((name: string, defaultRate: number) => {
    const newService: Service = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name,
      default_rate: defaultRate,
      created_at: new Date().toISOString(),
    };
    setServices((prev) => {
      const next = [...prev, newService];
      persist(next);
      return next;
    });
  }, []);

  const updateService = useCallback((id: string, updates: Partial<Service>) => {
    setServices((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...updates } : s));
      persist(next);
      return next;
    });
  }, []);

  const deleteService = useCallback((id: string) => {
    setServices((prev) => {
      const next = prev.filter((s) => s.id !== id);
      persist(next);
      return next;
    });
  }, []);

  return (
    <ServicesContext.Provider value={{ services, addService, updateService, deleteService }}>
      {children}
    </ServicesContext.Provider>
  );
}

export function useServices() {
  const ctx = useContext(ServicesContext);
  if (!ctx) throw new Error("useServices must be used within ServicesProvider");
  return ctx;
}
