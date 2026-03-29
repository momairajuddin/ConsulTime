export interface Client {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  hourly_rate: number;
  travel_rate: number;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface PauseEntry {
  pausedAt: string;
  resumedAt: string | null;
  reason: string | null;
}

export interface TimeEntry {
  id: string;
  client_id: string;
  service_id: string | null;
  start_time: string;
  end_time: string | null;
  duration_minutes: number;
  billable_minutes: number;
  total_amount: number;
  notes: string | null;
  travel_time_minutes: number;
  expenses: number;
  pauses: PauseEntry[];
  created_at: string;
  updated_at: string;
}

export interface PredefinedNote {
  id: string;
  text: string;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  default_rate: number;
  created_at: string;
}
