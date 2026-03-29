import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/api";
import type { Client } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

interface ClientsContextValue {
  clients: Client[];
  loading: boolean;
  addClient: (client: Omit<Client, "id" | "created_at" | "updated_at">) => void;
  updateClient: (id: string, updates: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  refreshClients: () => void;
}

const ClientsContext = createContext<ClientsContextValue | null>(null);

function normalizeClient(c: any): Client {
  return {
    ...c,
    hourly_rate: typeof c.hourly_rate === "string" ? parseFloat(c.hourly_rate) || 0 : c.hourly_rate ?? 0,
    travel_rate: typeof c.travel_rate === "string" ? parseFloat(c.travel_rate) || 0 : c.travel_rate ?? 0,
    latitude: c.latitude != null ? (typeof c.latitude === "string" ? parseFloat(c.latitude) : c.latitude) : null,
    longitude: c.longitude != null ? (typeof c.longitude === "string" ? parseFloat(c.longitude) : c.longitude) : null,
  };
}

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  const loadClients = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiRequest<{ success: boolean; clients: any[] }>("/clients");
      if (data.success) {
        setClients(data.clients.map(normalizeClient));
      }
    } catch (err) {
      console.error("[CLIENTS] Failed to load from API:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadClients();
    } else {
      setClients([]);
      setLoading(false);
    }
  }, [isAuthenticated, loadClients]);

  const addClient = useCallback(
    async (client: Omit<Client, "id" | "created_at" | "updated_at">) => {
      try {
        const data = await apiRequest<{ success: boolean; client: any }>("/clients", {
          method: "POST",
          body: JSON.stringify(client),
        });
        if (data.success) {
          setClients((prev) => [...prev, normalizeClient(data.client)]);
        }
      } catch (err) {
        console.error("[CLIENTS] Failed to add client:", err);
      }
    },
    []
  );

  const updateClient = useCallback(async (id: string, updates: Partial<Client>) => {
    try {
      const data = await apiRequest<{ success: boolean; client: any }>(`/clients/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (data.success) {
        setClients((prev) => prev.map((c) => (c.id === id ? normalizeClient(data.client) : c)));
      }
    } catch (err) {
      console.error("[CLIENTS] Failed to update client:", err);
    }
  }, []);

  const deleteClient = useCallback(async (id: string) => {
    try {
      const data = await apiRequest<{ success: boolean }>(`/clients/${id}`, {
        method: "DELETE",
      });
      if (data.success) {
        setClients((prev) => prev.filter((c) => c.id !== id));
      }
    } catch (err) {
      console.error("[CLIENTS] Failed to delete client:", err);
    }
  }, []);

  const refreshClients = useCallback(() => {
    loadClients();
  }, [loadClients]);

  return (
    <ClientsContext.Provider value={{ clients, loading, addClient, updateClient, deleteClient, refreshClients }}>
      {children}
    </ClientsContext.Provider>
  );
}

export function useClients() {
  const ctx = useContext(ClientsContext);
  if (!ctx) throw new Error("useClients must be used within ClientsProvider");
  return ctx;
}
