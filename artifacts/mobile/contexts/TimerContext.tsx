import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Client, TimeEntry } from "@/lib/types";

interface TimerState {
  isRunning: boolean;
  startTime: Date | null;
  elapsedSeconds: number;
  selectedClient: Client | null;
}

interface TimerContextValue {
  timerState: TimerState;
  selectClient: (client: Client | null) => void;
  startTimer: () => void;
  stopTimer: () => { startTime: Date; endTime: Date; elapsedSeconds: number } | null;
  resetTimer: () => void;
  timeEntries: TimeEntry[];
  addTimeEntry: (entry: TimeEntry) => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

const TIMER_STORAGE_KEY = "@timer_state";
const ENTRIES_STORAGE_KEY = "@time_entries";

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timerState, setTimerState] = useState<TimerState>({
    isRunning: false,
    startTime: null,
    elapsedSeconds: 0,
    selectedClient: null,
  });
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadPersistedState();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const loadPersistedState = async () => {
    try {
      const [timerJson, entriesJson] = await Promise.all([
        AsyncStorage.getItem(TIMER_STORAGE_KEY),
        AsyncStorage.getItem(ENTRIES_STORAGE_KEY),
      ]);
      if (entriesJson) {
        setTimeEntries(JSON.parse(entriesJson));
      }
      if (timerJson) {
        const saved = JSON.parse(timerJson);
        if (saved.isRunning && saved.startTime) {
          const start = new Date(saved.startTime);
          const elapsed = Math.floor((Date.now() - start.getTime()) / 1000);
          setTimerState({
            isRunning: true,
            startTime: start,
            elapsedSeconds: elapsed,
            selectedClient: saved.selectedClient,
          });
          startInterval(start);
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

  const startInterval = (start: Date) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start.getTime()) / 1000);
      setTimerState((prev) => ({ ...prev, elapsedSeconds: elapsed }));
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
      const next = { ...prev, isRunning: true, startTime: now, elapsedSeconds: 0 };
      persistTimerState(next);
      return next;
    });
    startInterval(now);
  }, []);

  const stopTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    let result: { startTime: Date; endTime: Date; elapsedSeconds: number } | null = null;
    setTimerState((prev) => {
      if (prev.startTime) {
        const endTime = new Date();
        const elapsed = Math.floor((endTime.getTime() - prev.startTime.getTime()) / 1000);
        result = { startTime: prev.startTime, endTime, elapsedSeconds: elapsed };
      }
      const next = { ...prev, isRunning: false, startTime: null, elapsedSeconds: 0 };
      persistTimerState(next);
      return next;
    });
    return result;
  }, []);

  const resetTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimerState((prev) => {
      const next = { ...prev, isRunning: false, startTime: null, elapsedSeconds: 0 };
      persistTimerState(next);
      return next;
    });
  }, []);

  const addTimeEntry = useCallback((entry: TimeEntry) => {
    setTimeEntries((prev) => {
      const next = [entry, ...prev];
      persistEntries(next);
      return next;
    });
  }, []);

  return (
    <TimerContext.Provider
      value={{ timerState, selectClient, startTimer, stopTimer, resetTimer, timeEntries, addTimeEntry }}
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
