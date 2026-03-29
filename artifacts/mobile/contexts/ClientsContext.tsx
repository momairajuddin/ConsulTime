import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
const CLIENTS_STORAGE_KEY = "@clients";

const SAMPLE_CLIENTS: Client[] = [
  {
    id: "1",
    name: "Acme Corporation",
    address: "123 Business Ave",
    phone: "(555) 123-4567",
    hourly_rate: 150,
    travel_rate: 50,
    latitude: null,
    longitude: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "2",
    name: "TechStart Inc",
    address: "456 Innovation Dr",
    phone: "(555) 987-6543",
    hourly_rate: 125,
    travel_rate: 40,
    latitude: null,
    longitude: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "3",
    name: "Global Solutions LLC",
    address: "789 Enterprise Blvd",
    phone: "(555) 456-7890",
    hourly_rate: 175,
    travel_rate: 60,
    latitude: null,
    longitude: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  const loadClients = async () => {
    try {
      const json = await AsyncStorage.getItem(CLIENTS_STORAGE_KEY);
      if (json) {
        setClients(JSON.parse(json));
      } else {
        setClients(SAMPLE_CLIENTS);
        await AsyncStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(SAMPLE_CLIENTS));
      }
    } catch {
      setClients(SAMPLE_CLIENTS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const persist = async (updated: Client[]) => {
    try {
      await AsyncStorage.setItem(CLIENTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const addClient = useCallback(
    (client: Omit<Client, "id" | "created_at" | "updated_at">) => {
      const newClient: Client = {
        ...client,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setClients((prev) => {
        const next = [...prev, newClient];
        persist(next);
        return next;
      });
    },
    []
  );

  const updateClient = useCallback((id: string, updates: Partial<Client>) => {
    setClients((prev) => {
      const next = prev.map((c) =>
        c.id === id ? { ...c, ...updates, updated_at: new Date().toISOString() } : c
      );
      persist(next);
      return next;
    });
  }, []);

  const deleteClient = useCallback((id: string) => {
    setClients((prev) => {
      const next = prev.filter((c) => c.id !== id);
      persist(next);
      return next;
    });
  }, []);

  const refreshClients = useCallback(() => {
    setLoading(true);
    loadClients();
  }, []);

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
