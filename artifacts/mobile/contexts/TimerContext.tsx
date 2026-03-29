import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import {
  roundStartDown,
  roundEndUp,
  calculateBillableMinutes,
  calculateTotalAmount,
} from "@/lib/billing";
import type { Client, TimeEntry, PauseEntry } from "@/lib/types";

interface TimerState {
  isRunning: boolean;
  isPaused: boolean;
  startTime: Date | null;
  elapsedSeconds: number;
  totalPausedMs: number;
  currentPauseStart: Date | null;
  pauses: PauseEntry[];
  selectedClient: Client | null;
}

interface TimerContextValue {
  timerState: TimerState;
  selectClient: (client: Client | null) => void;
  startTimer: () => void;
  pauseTimer: (reason?: string) => void;
  resumeTimer: () => void;
  stopTimer: () => { roundedStart: Date; roundedEnd: Date; actualMinutes: number; billableMinutes: number; pauses: PauseEntry[] } | null;
  resetTimer: () => void;
  timeEntries: TimeEntry[];
  addTimeEntry: (entry: TimeEntry) => void;
  deleteTimeEntry: (id: string) => void;
  saveTimeEntryToSupabase: (entry: TimeEntry) => Promise<boolean>;
  predefinedNotes: string[];
  addPredefinedNote: (note: string) => void;
  deletePredefinedNote: (note: string) => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

const TIMER_STORAGE_KEY = "@timer_state_v2";
const ENTRIES_STORAGE_KEY = "@time_entries";
const NOTES_STORAGE_KEY = "@predefined_notes";

const DEFAULT_PREDEFINED_NOTES = [
  "Regular session",
  "Initial consultation",
  "Follow-up visit",
  "Emergency call",
  "Phone consultation",
  "Documentation review",
  "Travel included",
];

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timerState, setTimerState] = useState<TimerState>({
    isRunning: false,
    isPaused: false,
    startTime: null,
    elapsedSeconds: 0,
    totalPausedMs: 0,
    currentPauseStart: null,
    pauses: [],
    selectedClient: null,
  });
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [predefinedNotes, setPredefinedNotes] = useState<string[]>(DEFAULT_PREDEFINED_NOTES);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadPersistedState();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const loadPersistedState = async () => {
    try {
      const [timerJson, entriesJson, notesJson] = await Promise.all([
        AsyncStorage.getItem(TIMER_STORAGE_KEY),
        AsyncStorage.getItem(ENTRIES_STORAGE_KEY),
        AsyncStorage.getItem(NOTES_STORAGE_KEY),
      ]);
      if (entriesJson) {
        setTimeEntries(JSON.parse(entriesJson));
      }
      if (notesJson) {
        setPredefinedNotes(JSON.parse(notesJson));
      }
      if (timerJson) {
        const saved = JSON.parse(timerJson);
        if (saved.startTime) {
          const start = new Date(saved.startTime);
          const pausedMs = saved.totalPausedMs || 0;
          const pauses: PauseEntry[] = saved.pauses || [];

          if (saved.isPaused && saved.currentPauseStart) {
            const pauseStart = new Date(saved.currentPauseStart);
            const activePauseMs = Date.now() - pauseStart.getTime();
            const totalPaused = pausedMs + activePauseMs;
            const elapsed = Math.floor((Date.now() - start.getTime() - totalPaused) / 1000);
            setTimerState({
              isRunning: true,
              isPaused: true,
              startTime: start,
              elapsedSeconds: Math.max(0, elapsed),
              totalPausedMs: pausedMs,
              currentPauseStart: pauseStart,
              pauses,
              selectedClient: saved.selectedClient,
            });
          } else if (saved.isRunning) {
            const elapsed = Math.floor((Date.now() - start.getTime() - pausedMs) / 1000);
            setTimerState({
              isRunning: true,
              isPaused: false,
              startTime: start,
              elapsedSeconds: Math.max(0, elapsed),
              totalPausedMs: pausedMs,
              currentPauseStart: null,
              pauses,
              selectedClient: saved.selectedClient,
            });
            startInterval(start, pausedMs);
          }
        } else if (saved.selectedClient) {
          setTimerState((prev) => ({ ...prev, selectedClient: saved.selectedClient }));
        }
      }
    } catch {}
  };

  const persistTimerState = async (state: Partial<TimerState>) => {
    try {
      await AsyncStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  };

  const persistEntries = async (entries: TimeEntry[]) => {
    try {
      await AsyncStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
    } catch {}
  };

  const startInterval = (start: Date, pausedMs: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setTimerState((prev) => {
        const totalPaused = prev.totalPausedMs;
        const elapsed = Math.floor((Date.now() - start.getTime() - totalPaused) / 1000);
        return { ...prev, elapsedSeconds: Math.max(0, elapsed) };
      });
    }, 1000);
  };

  const selectClient = useCallback((client: Client | null) => {
    setTimerState((prev) => {
      const next = { ...prev, selectedClient: client };
      persistTimerState(next);
      return next;
    });
  }, []);

  const startTimer = useCallback(() => {
    const now = new Date();
    setTimerState((prev) => {
      const next: TimerState = {
        ...prev,
        isRunning: true,
        isPaused: false,
        startTime: now,
        elapsedSeconds: 0,
        totalPausedMs: 0,
        currentPauseStart: null,
        pauses: [],
      };
      persistTimerState(next);
      return next;
    });
    startInterval(now, 0);
  }, []);

  const pauseTimer = useCallback((reason?: string) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    const pauseStart = new Date();
    setTimerState((prev) => {
      const newPause: PauseEntry = {
        pausedAt: pauseStart.toISOString(),
        resumedAt: null,
        reason: reason ?? null,
      };
      const next: TimerState = {
        ...prev,
        isPaused: true,
        currentPauseStart: pauseStart,
        pauses: [...prev.pauses, newPause],
      };
      persistTimerState(next);
      return next;
    });
  }, []);

  const resumeTimer = useCallback(() => {
    setTimerState((prev) => {
      if (!prev.currentPauseStart || !prev.startTime) return prev;
      const now = new Date();
      const pauseDuration = now.getTime() - prev.currentPauseStart.getTime();
      const newTotalPaused = prev.totalPausedMs + pauseDuration;
      const updatedPauses = prev.pauses.map((p, i) =>
        i === prev.pauses.length - 1 ? { ...p, resumedAt: now.toISOString() } : p
      );
      const next: TimerState = {
        ...prev,
        isPaused: false,
        currentPauseStart: null,
        totalPausedMs: newTotalPaused,
        pauses: updatedPauses,
      };
      persistTimerState(next);
      startInterval(prev.startTime, newTotalPaused);
      return next;
    });
  }, []);

  const stopTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    let result: {
      roundedStart: Date;
      roundedEnd: Date;
      actualMinutes: number;
      billableMinutes: number;
      pauses: PauseEntry[];
    } | null = null;

    setTimerState((prev) => {
      if (prev.startTime) {
        const now = new Date();
        let totalPaused = prev.totalPausedMs;
        let finalPauses = [...prev.pauses];
        if (prev.isPaused && prev.currentPauseStart) {
          const lastPauseDuration = now.getTime() - prev.currentPauseStart.getTime();
          totalPaused += lastPauseDuration;
          finalPauses = finalPauses.map((p, i) =>
            i === finalPauses.length - 1 ? { ...p, resumedAt: now.toISOString() } : p
          );
        }

        const roundedStart = roundStartDown(prev.startTime);
        const roundedEnd = roundEndUp(now);
        const actualMs = roundedEnd.getTime() - roundedStart.getTime() - totalPaused;
        const actualMinutes = Math.max(1, Math.round(actualMs / 60000));
        const billableMinutes = calculateBillableMinutes(actualMinutes);

        result = { roundedStart, roundedEnd, actualMinutes, billableMinutes, pauses: finalPauses };
      }

      const next: TimerState = {
        ...prev,
        isRunning: false,
        isPaused: false,
        startTime: null,
        elapsedSeconds: 0,
        totalPausedMs: 0,
        currentPauseStart: null,
        pauses: [],
      };
      persistTimerState(next);
      return next;
    });

    return result;
  }, []);

  const resetTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimerState((prev) => {
      const next: TimerState = {
        ...prev,
        isRunning: false,
        isPaused: false,
        startTime: null,
        elapsedSeconds: 0,
        totalPausedMs: 0,
        currentPauseStart: null,
        pauses: [],
      };
      persistTimerState(next);
      return next;
    });
  }, []);

  const saveTimeEntryToSupabase = useCallback(async (entry: TimeEntry): Promise<boolean> => {
    try {
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      if (!supabaseUrl) return false;

      const { error } = await supabase.from("time_entries").insert({
        id: entry.id,
        client_id: entry.client_id,
        service_id: entry.service_id,
        start_time: entry.start_time,
        end_time: entry.end_time,
        duration_minutes: entry.duration_minutes,
        billable_minutes: entry.billable_minutes,
        total_amount: entry.total_amount,
        notes: entry.notes,
        travel_time_minutes: entry.travel_time_minutes,
        expenses: entry.expenses,
        pauses: entry.pauses ?? [],
        created_at: entry.created_at,
        updated_at: entry.updated_at,
      });
      return !error;
    } catch {
      return false;
    }
  }, []);

  const addTimeEntry = useCallback((entry: TimeEntry) => {
    setTimeEntries((prev) => {
      const next = [entry, ...prev];
      persistEntries(next);
      return next;
    });
    saveTimeEntryToSupabase(entry);
  }, [saveTimeEntryToSupabase]);

  const deleteTimeEntry = useCallback((id: string) => {
    setTimeEntries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      persistEntries(next);
      return next;
    });
  }, []);

  const persistNotes = async (notes: string[]) => {
    try {
      await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {}
  };

  const addPredefinedNote = useCallback((note: string) => {
    setPredefinedNotes((prev) => {
      if (prev.includes(note)) return prev;
      const next = [...prev, note];
      persistNotes(next);
      return next;
    });
  }, []);

  const deletePredefinedNote = useCallback((note: string) => {
    setPredefinedNotes((prev) => {
      const next = prev.filter((n) => n !== note);
      persistNotes(next);
      return next;
    });
  }, []);

  return (
    <TimerContext.Provider
      value={{
        timerState,
        selectClient,
        startTimer,
        pauseTimer,
        resumeTimer,
        stopTimer,
        resetTimer,
        timeEntries,
        addTimeEntry,
        deleteTimeEntry,
        saveTimeEntryToSupabase,
        predefinedNotes,
        addPredefinedNote,
        deletePredefinedNote,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer must be used within TimerProvider");
  return ctx;
}
