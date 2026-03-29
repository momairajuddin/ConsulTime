import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  Modal,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import { useTimer } from "@/contexts/TimerContext";
import { useClients } from "@/contexts/ClientsContext";
import { formatDuration } from "@/lib/billing";
import { saveAndShareReport } from "@/lib/exportReport";

type FilterMode = "all" | "month" | "range";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function SummaryScreen() {
  const insets = useSafeAreaInsets();
  const { timeEntries, deleteTimeEntry } = useTimer();
  const { clients } = useClients();
  const { colors } = useTheme();

  const now = new Date();
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [alertMsg, setAlertMsg] = useState<{ visible: boolean; title: string; message: string }>({ visible: false, title: "", message: "" });
  const [deleteConfirm, setDeleteConfirm] = useState<{ visible: boolean; entryId: string; name: string } | null>(null);

  const getClientName = (clientId: string) => {
    return clients.find((c) => c.id === clientId)?.name ?? "Unknown";
  };

  const getClientRate = (clientId: string) => {
    return clients.find((c) => c.id === clientId)?.hourly_rate ?? 0;
  };

  const filteredEntries = useMemo(() => {
    if (filterMode === "all") return timeEntries;
    if (filterMode === "month") {
      return timeEntries.filter((e) => {
        const d = new Date(e.start_time);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      });
    }
    return timeEntries;
  }, [timeEntries, filterMode, selectedMonth, selectedYear]);

  const totalBillableMinutes = filteredEntries.reduce((sum, e) => sum + e.billable_minutes, 0);
  const totalAmount = filteredEntries.reduce((sum, e) => sum + e.total_amount, 0);
  const totalExpenses = filteredEntries.reduce((sum, e) => sum + (e.expenses || 0), 0);

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTimeRange = (start: string, end: string | null) => {
    const s = new Date(start).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    if (!end) return s;
    const e = new Date(end).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    return `${s} — ${e}`;
  };

  const handleExport = async () => {
    if (filteredEntries.length === 0) {
      setAlertMsg({ visible: true, title: "No Data", message: "There are no entries to export for the selected period." });
      return;
    }
    setExporting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const month = filterMode === "month" ? selectedMonth : now.getMonth();
    const year = filterMode === "month" ? selectedYear : now.getFullYear();
    const success = await saveAndShareReport({ entries: timeEntries, clients, month, year });
    setExporting(false);
    if (!success) {
      setAlertMsg({ visible: true, title: "Export Failed", message: "Could not generate the report. Make sure there are entries for the selected month." });
    }
  };

  const handleDeleteEntry = (entry: { id: string; client_id: string }) => {
    const name = getClientName(entry.client_id);
    setDeleteConfirm({ visible: true, entryId: entry.id, name });
  };

  const confirmDeleteEntry = () => {
    if (deleteConfirm) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      deleteTimeEntry(deleteConfirm.entryId);
      setDeleteConfirm(null);
    }
  };

  const prevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const webTopPadding = Platform.OS === "web" ? 67 : 0;
  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[s.container, { paddingTop: webTopPadding }]}>
      <View style={s.filterRow}>
        <TouchableOpacity
          style={[s.filterChip, filterMode === "all" && s.filterChipActive]}
          onPress={() => setFilterMode("all")}
          activeOpacity={0.7}
        >
          <Text style={[s.filterChipText, filterMode === "all" && s.filterChipTextActive]}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.filterChip, filterMode === "month" && s.filterChipActive]}
          onPress={() => setFilterMode("month")}
          activeOpacity={0.7}
        >
          <Text style={[s.filterChipText, filterMode === "month" && s.filterChipTextActive]}>Monthly</Text>
        </TouchableOpacity>
      </View>

      {filterMode === "month" ? (
        <View style={s.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={s.monthNavBtn} activeOpacity={0.7}>
            <Feather name="chevron-left" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowMonthPicker(true)} activeOpacity={0.7}>
            <Text style={s.monthNavText}>
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={nextMonth} style={s.monthNavBtn} activeOpacity={0.7}>
            <Feather name="chevron-right" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={s.statsRow}>
        <View style={s.statCard}>
          <Feather name="clock" size={18} color={colors.primary} />
          <Text style={s.statValue}>{formatDuration(totalBillableMinutes)}</Text>
          <Text style={s.statLabel}>Billable</Text>
        </View>
        <View style={s.statCard}>
          <Feather name="dollar-sign" size={18} color={colors.success} />
          <Text style={s.statValue}>${totalAmount.toFixed(2)}</Text>
          <Text style={s.statLabel}>Earned</Text>
        </View>
        <View style={s.statCard}>
          <Feather name="file-text" size={18} color={colors.warning} />
          <Text style={s.statValue}>{filteredEntries.length}</Text>
          <Text style={s.statLabel}>Entries</Text>
        </View>
      </View>

      {totalExpenses > 0 ? (
        <View style={s.expensesBanner}>
          <Feather name="credit-card" size={14} color={colors.primary} />
          <Text style={s.expensesBannerText}>
            Expenses: ${totalExpenses.toFixed(2)}
          </Text>
        </View>
      ) : null}

      <FlatList
        data={filteredEntries}
        keyExtractor={(item) => item.id}
        scrollEnabled={filteredEntries.length > 0}
        contentContainerStyle={[
          s.listContent,
          filteredEntries.length === 0 && s.emptyContainer,
        ]}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.entryCard}
            onLongPress={() => handleDeleteEntry(item)}
            activeOpacity={0.9}
          >
            <View style={s.entryHeader}>
              <View style={s.entryClientRow}>
                <View style={s.entryAvatar}>
                  <Text style={s.entryAvatarText}>{getClientName(item.client_id).charAt(0)}</Text>
                </View>
                <View>
                  <Text style={s.entryClient}>{getClientName(item.client_id)}</Text>
                  <Text style={s.entryDate}>{formatDate(item.start_time)}</Text>
                </View>
              </View>
              <Text style={s.entryAmount}>${item.total_amount.toFixed(2)}</Text>
            </View>
            <View style={s.entryDetails}>
              <View style={s.entryDetailItem}>
                <Feather name="clock" size={13} color={colors.textTertiary} />
                <Text style={s.entryDetailText}>{formatTimeRange(item.start_time, item.end_time)}</Text>
              </View>
              <View style={s.entryDetailItem}>
                <Feather name="activity" size={13} color={colors.textTertiary} />
                <Text style={s.entryDetailText}>
                  {formatDuration(item.billable_minutes)} billed @ ${getClientRate(item.client_id).toFixed(0)}/hr
                </Text>
              </View>
            </View>
            {item.expenses > 0 || item.travel_time_minutes > 0 ? (
              <View style={s.entryExtras}>
                {item.expenses > 0 ? (
                  <View style={s.extraBadge}>
                    <Feather name="dollar-sign" size={11} color={colors.primary} />
                    <Text style={s.extraBadgeText}>${item.expenses.toFixed(2)}</Text>
                  </View>
                ) : null}
                {item.travel_time_minutes > 0 ? (
                  <View style={s.extraBadge}>
                    <Feather name="navigation" size={11} color={colors.primary} />
                    <Text style={s.extraBadgeText}>{item.travel_time_minutes}m travel</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            {item.notes ? (
              <View style={s.notesRow}>
                <Feather name="message-square" size={13} color={colors.textTertiary} />
                <Text style={s.notesText} numberOfLines={2}>{item.notes}</Text>
              </View>
            ) : null}
            {item.pauses && item.pauses.length > 0 ? (
              <View style={s.pauseBadge}>
                <Feather name="pause-circle" size={12} color={colors.warning} />
                <Text style={s.pauseBadgeText}>
                  {item.pauses.length} pause{item.pauses.length !== 1 ? "s" : ""}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <Feather name="inbox" size={48} color={colors.textTertiary} />
            <Text style={s.emptyTitle}>No Time Entries</Text>
            <Text style={s.emptySubtext}>
              {filterMode === "month"
                ? `No entries for ${MONTH_NAMES[selectedMonth]} ${selectedYear}`
                : "Start tracking time to see your summary here"}
            </Text>
          </View>
        }
      />

      {filteredEntries.length > 0 ? (
        <TouchableOpacity
          style={[s.exportFab, { bottom: Platform.OS === "web" ? 100 : insets.bottom + 90 }]}
          onPress={handleExport}
          activeOpacity={0.8}
          disabled={exporting}
        >
          <Feather name="download" size={20} color="#fff" />
        </TouchableOpacity>
      ) : null}

      <Modal visible={alertMsg.visible} animationType="fade" transparent>
        <View style={s.pickerOverlay}>
          <View style={s.pickerCard}>
            <Text style={s.pickerTitle}>{alertMsg.title}</Text>
            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: colors.textSecondary, textAlign: "center", marginBottom: 16 }}>{alertMsg.message}</Text>
            <TouchableOpacity
              style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center" }}
              onPress={() => setAlertMsg({ visible: false, title: "", message: "" })}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={deleteConfirm?.visible === true} animationType="fade" transparent>
        <View style={s.pickerOverlay}>
          <View style={s.pickerCard}>
            <Text style={s.pickerTitle}>Delete Entry</Text>
            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: colors.textSecondary, textAlign: "center", marginBottom: 16 }}>Remove this entry for {deleteConfirm?.name}?</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: colors.surfaceSecondary, borderRadius: 12, paddingVertical: 12, alignItems: "center" }}
                onPress={() => setDeleteConfirm(null)}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: "#fee2e2", borderRadius: 12, paddingVertical: 12, alignItems: "center" }}
                onPress={confirmDeleteEntry}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#dc2626" }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showMonthPicker} animationType="fade" transparent>
        <TouchableOpacity
          style={s.pickerOverlay}
          activeOpacity={1}
          onPress={() => setShowMonthPicker(false)}
        >
          <View style={s.pickerCard}>
            <View style={s.pickerYearRow}>
              <TouchableOpacity onPress={() => setSelectedYear((y) => y - 1)}>
                <Feather name="chevron-left" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={s.pickerYear}>{selectedYear}</Text>
              <TouchableOpacity onPress={() => setSelectedYear((y) => y + 1)}>
                <Feather name="chevron-right" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={s.pickerGrid}>
              {MONTH_NAMES.map((m, i) => {
                const isActive = i === selectedMonth;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[s.pickerMonth, isActive && s.pickerMonthActive]}
                    onPress={() => {
                      setSelectedMonth(i);
                      setShowMonthPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[s.pickerMonthText, isActive && s.pickerMonthTextActive]}>
                      {m.slice(0, 3)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    filterRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      paddingTop: 14,
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 24,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: colors.text,
    },
    filterChipTextActive: {
      color: "#fff",
    },
    monthNav: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    monthNavBtn: {
      padding: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
    },
    monthNavText: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    statsRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      paddingTop: 10,
      gap: 10,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.borderLight,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    statValue: {
      fontSize: 17,
      fontFamily: "Inter_700Bold",
      color: colors.text,
    },
    statLabel: {
      fontSize: 11,
      fontFamily: "Inter_500Medium",
      color: colors.textTertiary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    expensesBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginHorizontal: 16,
      marginTop: 10,
      paddingHorizontal: 14,
      paddingVertical: 8,
      backgroundColor: colors.primaryLight,
      borderRadius: 10,
    },
    expensesBannerText: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.primaryDark,
    },
    listContent: {
      padding: 16,
      gap: 10,
      paddingBottom: 100,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
    },
    entryCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      gap: 10,
      borderWidth: 1,
      borderColor: colors.borderLight,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    entryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    entryClientRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    entryAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    entryAvatarText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    entryClient: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    entryDate: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.textTertiary,
      marginTop: 1,
    },
    entryAmount: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      color: colors.success,
    },
    entryDetails: {
      gap: 4,
    },
    entryDetailItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    entryDetailText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
    },
    entryExtras: {
      flexDirection: "row",
      gap: 8,
    },
    extraBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primaryLight,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    extraBadgeText: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      color: colors.primaryDark,
    },
    notesRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 6,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderLight,
    },
    notesText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      flex: 1,
    },
    pauseBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    pauseBadgeText: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.warning,
    },
    emptyState: {
      alignItems: "center",
      gap: 8,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.textSecondary,
      marginTop: 4,
    },
    emptySubtext: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textTertiary,
      textAlign: "center",
    },
    exportFab: {
      position: "absolute",
      right: 20,
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 6,
    },
    pickerOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      paddingHorizontal: 30,
    },
    pickerCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      gap: 16,
    },
    pickerYearRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    pickerYear: {
      fontSize: 20,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    pickerGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    pickerMonth: {
      width: "30%" as any,
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },
    pickerMonthActive: {
      backgroundColor: colors.primary,
    },
    pickerMonthText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: colors.text,
    },
    pickerMonthTextActive: {
      color: "#fff",
      fontFamily: "Inter_600SemiBold",
    },
  });
