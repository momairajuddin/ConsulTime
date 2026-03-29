const MINIMUM_BILLABLE_MINUTES = 120;
const INCREMENT_MINUTES = 30;
const ROUND_INTERVAL_MINUTES = 15;

export function roundStartDown(date: Date): Date {
  const d = new Date(date);
  const minutes = d.getMinutes();
  const rounded = Math.floor(minutes / ROUND_INTERVAL_MINUTES) * ROUND_INTERVAL_MINUTES;
  d.setMinutes(rounded, 0, 0);
  return d;
}

export function roundEndUp(date: Date): Date {
  const d = new Date(date);
  const minutes = d.getMinutes();
  const seconds = d.getSeconds();
  const ms = d.getMilliseconds();
  if (minutes % ROUND_INTERVAL_MINUTES === 0 && seconds === 0 && ms === 0) {
    return d;
  }
  const rounded = Math.ceil(minutes / ROUND_INTERVAL_MINUTES) * ROUND_INTERVAL_MINUTES;
  d.setMinutes(rounded, 0, 0);
  return d;
}

export function calculateBillableMinutes(actualMinutes: number): number {
  if (actualMinutes <= 0) return MINIMUM_BILLABLE_MINUTES;
  const rounded = Math.ceil(actualMinutes / INCREMENT_MINUTES) * INCREMENT_MINUTES;
  return Math.max(rounded, MINIMUM_BILLABLE_MINUTES);
}

export function calculateTotalAmount(billableMinutes: number, hourlyRate: number): number {
  return parseFloat(((billableMinutes / 60) * hourlyRate).toFixed(2));
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
