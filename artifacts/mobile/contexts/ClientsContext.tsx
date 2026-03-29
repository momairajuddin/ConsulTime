import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/api";
import type { Client } from "@/lib/types";

interface ClientsContextValue {
  clients: Client[];
  loading: boolean;
  addClient: (client: Omit<Client, "id" | "created_at" | "updated_at">) => void;
  updateClient: (id: string, updates: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  refreshClients: () => void;
}

const ClientsContext = createContext<ClientsContextValue | null>(null);

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  const loadClients = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiRequest<{ success: boolean; clients: Client[] }>("/clients");
      if (data.success) {
        setClients(data.clients);
      }
    } catch (err) {
      console.error("[CLIENTS] Failed to load from API:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const addClient = useCallback(
    async (client: Omit<Client, "id" | "created_at" | "updated_at">) => {
      try {
        const data = await apiRequest<{ success: boolean; client: Client }>("/clients", {
          method: "POST",
          body: JSON.stringify(client),
        });
        if (data.success) {
          setClients((prev) => [...prev, data.client]);
        }
      } catch (err) {
        console.error("[CLIENTS] Failed to add client:", err);
      }
    },
    []
  );

  const updateClient = useCallback(async (id: string, updates: Partial<Client>) => {
    try {
      const data = await apiRequest<{ success: boolean; client: Client }>(`/clients/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (data.success) {
        setClients((prev) => prev.map((c) => (c.id === id ? data.client : c)));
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
