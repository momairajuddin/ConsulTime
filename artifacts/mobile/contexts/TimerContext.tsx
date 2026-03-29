import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "@/lib/api";
import {
  roundStartDown,
  roundEndUp,
  calculateBillableMinutes,
  calculateTotalAmount,
} from "@/lib/billing";
import type { Client, TimeEntry, PauseEntry } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

interface TimerState {
  isRunning: boolean;
  isPaused: boolean;
  startTime: Date | null;
  elapsedSeconds: number;
  totalPausedMs: number;
  currentPauseStart: Date | null;
  pauses: PauseEntry[];
  selectedClient: Client | null;
  timerLimitHours: number;
  extensionsUsed: number;
}

type TimerLimitEvent = { type: "limit_reached"; extensionsUsed: number; canExtend: boolean; nextExtensionHours: number } | { type: "midnight_stop" };

interface TimerContextValue {
  timerState: TimerState;
  selectClient: (client: Client | null) => void;
  startTimer: () => void;
  pauseTimer: (reason?: string) => void;
  resumeTimer: () => void;
  stopTimer: () => { roundedStart: Date; roundedEnd: Date; actualMinutes: number; billableMinutes: number; pauses: PauseEntry[] } | null;
  resetTimer: () => void;
  extendTimer: () => void;
  timerLimitEvent: TimerLimitEvent | null;
  clearTimerLimitEvent: () => void;
  timeEntries: TimeEntry[];
  addTimeEntry: (entry: Omit<TimeEntry, "id" | "created_at" | "updated_at"> & { id?: string }) => Promise<{ success: boolean; subscriptionLimit?: boolean }>;
  deleteTimeEntry: (id: string) => void;
  saveTimeEntryToSupabase: (entry: Omit<TimeEntry, "id" | "created_at" | "updated_at"> & { id?: string }) => Promise<{ success: boolean; subscriptionLimit?: boolean; savedEntry?: TimeEntry }>;
  predefinedNotes: string[];
  addPredefinedNote: (note: string) => void;
  deletePredefinedNote: (note: string) => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

const TIMER_STORAGE_KEY = "@timer_state_v2";

const DEFAULT_PREDEFINED_NOTES = [
  "Regular session",
  "Initial consultation",
  "Follow-up visit",
  "Emergency call",
  "Phone consultation",
  "Documentation review",
  "Travel included",
];

const INITIAL_LIMIT_HOURS = 8;
const EXTENSION_HOURS = [4, 2];

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [timerState, setTimerState] = useState<TimerState>({
    isRunning: false,
    isPaused: false,
    startTime: null,
    elapsedSeconds: 0,
    totalPausedMs: 0,
    currentPauseStart: null,
    pauses: [],
    selectedClient: null,
    timerLimitHours: INITIAL_LIMIT_HOURS,
    extensionsUsed: 0,
  });
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [predefinedNotes, setPredefinedNotes] = useState<string[]>(DEFAULT_PREDEFINED_NOTES);
  const [predefinedNotesMap, setPredefinedNotesMap] = useState<Map<string, string>>(new Map());
  const [timerLimitEvent, setTimerLimitEvent] = useState<TimerLimitEvent | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const limitTriggeredRef = useRef(false);
  const midnightTriggeredRef = useRef(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadPersistedState();
      loadTimeEntriesFromApi();
      loadPredefinedNotesFromApi();
    } else {
      setTimeEntries([]);
      setPredefinedNotes(DEFAULT_PREDEFINED_NOTES);
      setPredefinedNotesMap(new Map());
      setTimerState({
        isRunning: false,
        isPaused: false,
        startTime: null,
        elapsedSeconds: 0,
        totalPausedMs: 0,
        currentPauseStart: null,
        pauses: [],
        selectedClient: null,
        timerLimitHours: INITIAL_LIMIT_HOURS,
        extensionsUsed: 0,
      });
      setTimerLimitEvent(null);
      limitTriggeredRef.current = false;
      midnightTriggeredRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
      AsyncStorage.removeItem(TIMER_STORAGE_KEY);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isAuthenticated]);

  const normalizeTimeEntry = (e: any): TimeEntry => ({
    ...e,
    total_amount: typeof e.total_amount === "string" ? parseFloat(e.total_amount) || 0 : e.total_amount ?? 0,
    expenses: typeof e.expenses === "string" ? parseFloat(e.expenses) || 0 : e.expenses ?? 0,
    duration_minutes: typeof e.duration_minutes === "string" ? parseInt(e.duration_minutes, 10) || 0 : e.duration_minutes ?? 0,
    billable_minutes: typeof e.billable_minutes === "string" ? parseInt(e.billable_minutes, 10) || 0 : e.billable_minutes ?? 0,
    travel_time_minutes: typeof e.travel_time_minutes === "string" ? parseInt(e.travel_time_minutes, 10) || 0 : e.travel_time_minutes ?? 0,
  });

  const loadTimeEntriesFromApi = async () => {
    try {
      const data = await apiRequest<{ success: boolean; timeEntries: any[] }>("/time-entries");
      if (data.success) {
        setTimeEntries(data.timeEntries.map(normalizeTimeEntry));
      }
    } catch (err) {
      console.error("[TIMER] Failed to load time entries from API:", err);
    }
  };

  const loadPredefinedNotesFromApi = async () => {
    try {
      const data = await apiRequest<{ success: boolean; notes: { id: string; text: string }[] }>("/predefined-notes");
      if (data.success && data.notes.length > 0) {
        const texts = data.notes.map((n) => n.text);
        const noteMap = new Map(data.notes.map((n) => [n.text, n.id]));
        setPredefinedNotes(texts);
        setPredefinedNotesMap(noteMap);
      }
    } catch (err) {
      console.error("[TIMER] Failed to load predefined notes from API:", err);
    }
  };

  const loadPersistedState = async () => {
    try {
      const timerJson = await AsyncStorage.getItem(TIMER_STORAGE_KEY);
      if (timerJson) {
        const saved = JSON.parse(timerJson);
        if (saved.startTime) {
          const start = new Date(saved.startTime);
          const pausedMs = saved.totalPausedMs || 0;
          const pauses: PauseEntry[] = saved.pauses || [];

          const limitHours = saved.timerLimitHours ?? INITIAL_LIMIT_HOURS;
          const extsUsed = saved.extensionsUsed ?? 0;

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
              timerLimitHours: limitHours,
              extensionsUsed: extsUsed,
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
              timerLimitHours: limitHours,
              extensionsUsed: extsUsed,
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

  const startInterval = (start: Date, pausedMs: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    limitTriggeredRef.current = false;
    midnightTriggeredRef.current = false;
    intervalRef.current = setInterval(() => {
      setTimerState((prev) => {
        const totalPaused = prev.totalPausedMs;
        const elapsed = Math.floor((Date.now() - start.getTime() - totalPaused) / 1000);
        const elapsedHours = elapsed / 3600;

        const now = new Date();
        const startDate = new Date(start);
        const crossedMidnight = now.getDate() !== startDate.getDate() || now.getMonth() !== startDate.getMonth() || now.getFullYear() !== startDate.getFullYear();

        if (crossedMidnight && !midnightTriggeredRef.current) {
          midnightTriggeredRef.current = true;
          setTimeout(() => setTimerLimitEvent({ type: "midnight_stop" }), 0);
        } else if (elapsedHours >= prev.timerLimitHours && !limitTriggeredRef.current && !crossedMidnight) {
          limitTriggeredRef.current = true;
          const canExtend = prev.extensionsUsed < EXTENSION_HOURS.length;
          const nextExtensionHours = canExtend ? EXTENSION_HOURS[prev.extensionsUsed] : 0;
          setTimeout(() => setTimerLimitEvent({ type: "limit_reached", extensionsUsed: prev.extensionsUsed, canExtend, nextExtensionHours }), 0);
        }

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
    limitTriggeredRef.current = false;
    midnightTriggeredRef.current = false;
    setTimerLimitEvent(null);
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
        timerLimitHours: INITIAL_LIMIT_HOURS,
        extensionsUsed: 0,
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
        timerLimitHours: INITIAL_LIMIT_HOURS,
        extensionsUsed: 0,
      };
      persistTimerState(next);
      return next;
    });

    return result;
  }, []);

  const resetTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    limitTriggeredRef.current = false;
    midnightTriggeredRef.current = false;
    setTimerLimitEvent(null);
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
        timerLimitHours: INITIAL_LIMIT_HOURS,
        extensionsUsed: 0,
      };
      persistTimerState(next);
      return next;
    });
  }, []);

  const extendTimer = useCallback(() => {
    setTimerLimitEvent(null);
    limitTriggeredRef.current = false;
    setTimerState((prev) => {
      if (prev.extensionsUsed >= EXTENSION_HOURS.length) return prev;
      const addHours = EXTENSION_HOURS[prev.extensionsUsed];
      const next: TimerState = {
        ...prev,
        timerLimitHours: prev.timerLimitHours + addHours,
        extensionsUsed: prev.extensionsUsed + 1,
      };
      persistTimerState(next);
      return next;
    });
  }, []);

  const clearTimerLimitEvent = useCallback(() => {
    setTimerLimitEvent(null);
  }, []);

  const saveTimeEntryToSupabase = useCallback(async (entry: Omit<TimeEntry, "id" | "created_at" | "updated_at"> & { id?: string }): Promise<{ success: boolean; subscriptionLimit?: boolean; savedEntry?: TimeEntry }> => {
    try {
      const data = await apiRequest<{ success: boolean; timeEntry: any }>("/time-entries", {
        method: "POST",
        body: JSON.stringify(entry),
      });
      if (data.success && data.timeEntry) {
        return { success: true, savedEntry: normalizeTimeEntry(data.timeEntry) };
      }
      return { success: data.success };
    } catch (err: any) {
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("subscription_limit") || msg.includes("free tier") || msg.includes("entry limit") || msg.includes("limit reached")) {
        return { success: false, subscriptionLimit: true };
      }
      console.error("[TIMER] Failed to save time entry:", err);
      return { success: false };
    }
  }, []);

  const addTimeEntry = useCallback(async (entry: Omit<TimeEntry, "id" | "created_at" | "updated_at"> & { id?: string }): Promise<{ success: boolean; subscriptionLimit?: boolean }> => {
    const result = await saveTimeEntryToSupabase(entry);
    if (result.success && result.savedEntry) {
      setTimeEntries((prev) => [result.savedEntry!, ...prev]);
    }
    return result;
  }, [saveTimeEntryToSupabase]);

  const deleteTimeEntry = useCallback(async (id: string) => {
    try {
      await apiRequest(`/time-entries/${id}`, { method: "DELETE" });
      setTimeEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      console.error("[TIMER] Failed to delete time entry:", err);
      setTimeEntries((prev) => prev.filter((e) => e.id !== id));
    }
  }, []);

  const addPredefinedNote = useCallback(async (note: string) => {
    try {
      const data = await apiRequest<{ success: boolean; note: { id: string; text: string } }>("/predefined-notes", {
        method: "POST",
        body: JSON.stringify({ text: note }),
      });
      if (data.success) {
        setPredefinedNotes((prev) => {
          if (prev.includes(note)) return prev;
          return [...prev, note];
        });
        setPredefinedNotesMap((prev) => new Map(prev).set(note, data.note.id));
      }
    } catch (err) {
      console.error("[TIMER] Failed to add predefined note:", err);
    }
  }, []);

  const deletePredefinedNote = useCallback(async (note: string) => {
    const noteId = predefinedNotesMap.get(note);
    if (noteId) {
      try {
        await apiRequest(`/predefined-notes/${noteId}`, { method: "DELETE" });
      } catch (err) {
        console.error("[TIMER] Failed to delete predefined note:", err);
      }
    }
    setPredefinedNotes((prev) => prev.filter((n) => n !== note));
    setPredefinedNotesMap((prev) => {
      const next = new Map(prev);
      next.delete(note);
      return next;
    });
  }, [predefinedNotesMap]);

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
        extendTimer,
        timerLimitEvent,
        clearTimerLimitEvent,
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
