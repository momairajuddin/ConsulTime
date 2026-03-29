export const API_BASE = "/api";

export function getToken() {
  return localStorage.getItem("auth_token");
}

export function setToken(token: string) {
  localStorage.setItem("auth_token", token);
}

export function clearToken() {
  localStorage.removeItem("auth_token");
}

type AuthExpiredHandler = () => void;
let onAuthExpired: AuthExpiredHandler | null = null;

export function setAuthExpiredHandler(handler: AuthExpiredHandler) {
  onAuthExpired = handler;
}

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearToken();
    onAuthExpired?.();
    throw new Error("Unauthorized");
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new Error("Server returned an invalid response");
  }

  if (!response.ok || !data.success) {
    throw new Error(data.error || "An API error occurred");
  }

  return data;
}

// Common Types
export interface User {
  id: number;
  email: string;
}

export interface Client {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  hourly_rate: number;
  latitude?: number;
  longitude?: number;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  name: string;
  default_rate: number;
  created_at: string;
}

export interface TimeEntry {
  id: string;
  client_id: string;
  service_id?: string;
  client_name?: string;
  service_name?: string;
  start_time: string;
  end_time?: string;
  duration_minutes: number;
  billable_minutes: number;
  total_amount: number;
  notes?: string;
  pauses?: any[];
  travel_time_minutes: number;
  expenses: number;
  created_at: string;
  updated_at: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface Invoice {
  id: string;
  client_id: string;
  client_name?: string;
  client_address?: string;
  client_phone?: string;
  invoice_number: string;
  date: string;
  due_date?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount: number;
  total: number;
  notes?: string;
  status: "draft" | "sent" | "paid";
  line_items: InvoiceLineItem[];
  sent_at?: string;
  created_at: string;
  updated_at: string;
}
