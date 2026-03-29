import * as XLSX from "xlsx";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as MailComposer from "expo-mail-composer";
import { Platform } from "react-native";
import type { TimeEntry, Client } from "./types";
import { formatDuration } from "./billing";
import { apiRequest } from "./api";

export interface ExportOptions {
  entries: TimeEntry[];
  clients: Client[];
  month: number;
  year: number;
}

function getClientName(clients: Client[], clientId: string): string {
  return clients.find((c) => c.id === clientId)?.name ?? "Unknown";
}

function getClientRate(clients: Client[], clientId: string): number {
  return clients.find((c) => c.id === clientId)?.hourly_rate ?? 0;
}

export function generateMonthlyReport(options: ExportOptions) {
  const { entries, clients, month, year } = options;

  const monthEntries = entries.filter((e) => {
    const d = new Date(e.start_time);
    return d.getMonth() === month && d.getFullYear() === year;
  });

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const rows = monthEntries.map((e) => ({
    "Client Name": getClientName(clients, e.client_id),
    "Date": new Date(e.start_time).toLocaleDateString("en-US"),
    "Notes": e.notes ?? "",
    "Time Spent": formatDuration(e.billable_minutes),
    "Bill Rate ($/hr)": getClientRate(clients, e.client_id),
    "Expenses ($)": e.expenses || 0,
    "Travel (min)": e.travel_time_minutes || 0,
    "Total ($)": e.total_amount,
  }));

  if (rows.length > 0) {
    rows.push({
      "Client Name": "",
      "Date": "",
      "Notes": "",
      "Time Spent": "",
      "Bill Rate ($/hr)": "" as any,
      "Expenses ($)": "" as any,
      "Travel (min)": "" as any,
      "Total ($)": "" as any,
    });
    rows.push({
      "Client Name": "TOTAL",
      "Date": "",
      "Notes": "",
      "Time Spent": formatDuration(monthEntries.reduce((s, e) => s + e.billable_minutes, 0)),
      "Bill Rate ($/hr)": "" as any,
      "Expenses ($)": monthEntries.reduce((s, e) => s + (e.expenses || 0), 0),
      "Travel (min)": monthEntries.reduce((s, e) => s + (e.travel_time_minutes || 0), 0),
      "Total ($)": monthEntries.reduce((s, e) => s + e.total_amount, 0),
    });
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${monthNames[month]} ${year}`);

  const colWidths = [
    { wch: 20 }, { wch: 12 }, { wch: 30 }, { wch: 12 },
    { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
  ];
  ws["!cols"] = colWidths;

  const wbout = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
  const fileName = `TimeReport_${monthNames[month]}_${year}.xlsx`;

  return { wbout, fileName, monthName: monthNames[month], entryCount: monthEntries.length };
}

export async function saveAndShareReport(options: ExportOptions): Promise<boolean> {
  try {
    const { wbout, fileName, entryCount } = generateMonthlyReport(options);

    if (entryCount === 0) {
      return false;
    }

    if (Platform.OS === "web") {
      const byteChars = atob(wbout);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      return true;
    }

    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, wbout, {
      encoding: FileSystem.EncodingType.Base64,
    });

    await Sharing.shareAsync(fileUri, {
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      dialogTitle: `Share ${fileName}`,
    });

    return true;
  } catch {
    return false;
  }
}

export async function emailMonthlyReport(
  options: ExportOptions,
  recipientEmail?: string
): Promise<boolean> {
  try {
    const { wbout, fileName, monthName, entryCount } = generateMonthlyReport(options);

    if (entryCount === 0) return false;

    const totalAmount = options.entries
      .filter((e) => {
        const d = new Date(e.start_time);
        return d.getMonth() === options.month && d.getFullYear() === options.year;
      })
      .reduce((s, e) => s + e.total_amount, 0);

    if (Platform.OS === "web") {
      if (!recipientEmail) return false;
      const result = await apiRequest<{ success: boolean }>("/send-email", {
        method: "POST",
        body: JSON.stringify({
          to: recipientEmail,
          subject: `Time Report — ${monthName} ${options.year}`,
          text: `Please find attached the time tracking report for ${monthName} ${options.year}.\n\nEntries: ${entryCount}\nTotal: $${totalAmount.toFixed(2)}\n\nGenerated by Time Tracker`,
          attachment: {
            filename: fileName,
            content: wbout,
            contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        }),
      });
      return result.success === true;
    }

    const available = await MailComposer.isAvailableAsync();
    if (!available) {
      return saveAndShareReport(options);
    }

    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, wbout, {
      encoding: FileSystem.EncodingType.Base64,
    });

    await MailComposer.composeAsync({
      recipients: recipientEmail ? [recipientEmail] : [],
      subject: `Time Report — ${monthName} ${options.year}`,
      body: `Please find attached the time tracking report for ${monthName} ${options.year}.\n\nEntries: ${entryCount}\nTotal: $${totalAmount.toFixed(2)}\n\nGenerated by Time Tracker`,
      attachments: [fileUri],
    });

    return true;
  } catch {
    return false;
  }
}
