import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/api";
import type { Service } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

interface ServicesContextValue {
  services: Service[];
  addService: (name: string, defaultRate: number) => void;
  updateService: (id: string, updates: Partial<Service>) => void;
  deleteService: (id: string) => void;
  refreshServices: () => void;
}

const ServicesContext = createContext<ServicesContextValue | null>(null);

function normalizeService(s: any): Service {
  return {
    ...s,
    default_rate: typeof s.default_rate === "string" ? parseFloat(s.default_rate) || 0 : s.default_rate ?? 0,
  };
}

export function ServicesProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [services, setServices] = useState<Service[]>([]);

  const loadServices = useCallback(async () => {
    try {
      const data = await apiRequest<{ success: boolean; services: any[] }>("/services");
      if (data.success) {
        setServices(data.services.map(normalizeService));
      }
    } catch (err) {
      console.error("[SERVICES] Failed to load from API:", err);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadServices();
    } else {
      setServices([]);
    }
  }, [isAuthenticated, loadServices]);

  const addService = useCallback(async (name: string, defaultRate: number) => {
    try {
      const data = await apiRequest<{ success: boolean; service: any }>("/services", {
        method: "POST",
        body: JSON.stringify({ name, default_rate: defaultRate }),
      });
      if (data.success) {
        setServices((prev) => [...prev, normalizeService(data.service)]);
      }
    } catch (err) {
      console.error("[SERVICES] Failed to add service:", err);
    }
  }, []);

  const updateService = useCallback(async (id: string, updates: Partial<Service>) => {
    try {
      const data = await apiRequest<{ success: boolean; service: any }>(`/services/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (data.success) {
        setServices((prev) => prev.map((s) => (s.id === id ? normalizeService(data.service) : s)));
      }
    } catch (err) {
      console.error("[SERVICES] Failed to update service:", err);
    }
  }, []);

  const deleteService = useCallback(async (id: string) => {
    try {
      const data = await apiRequest<{ success: boolean }>(`/services/${id}`, {
        method: "DELETE",
      });
      if (data.success) {
        setServices((prev) => prev.filter((s) => s.id !== id));
      }
    } catch (err) {
      console.error("[SERVICES] Failed to delete service:", err);
    }
  }, []);

  const refreshServices = useCallback(() => {
    loadServices();
  }, [loadServices]);

  return (
    <ServicesContext.Provider value={{ services, addService, updateService, deleteService, refreshServices }}>
      {children}
    </ServicesContext.Provider>
  );
}

export function useServices() {
  const ctx = useContext(ServicesContext);
  if (!ctx) throw new Error("useServices must be used within ServicesProvider");
  return ctx;
}
