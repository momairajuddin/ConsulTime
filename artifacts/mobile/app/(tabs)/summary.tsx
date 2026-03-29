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
import Colors from "@/constants/colors";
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

  const now = new Date();
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [exporting, setExporting] = useState(false);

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
      Alert.alert("No Data", "There are no entries to export for the selected period.");
      return;
    }
    setExporting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const month = filterMode === "month" ? selectedMonth : now.getMonth();
    const year = filterMode === "month" ? selectedYear : now.getFullYear();
    const success = await saveAndShareReport({ entries: timeEntries, clients, month, year });
    setExporting(false);
    if (!success) {
      Alert.alert("Export Failed", "Could not generate the report. Make sure there are entries for the selected month.");
    }
  };

  const handleDeleteEntry = (entry: { id: string; client_id: string }) => {
    const name = getClientName(entry.client_id);
    Alert.alert("Delete Entry", `Remove this entry for ${name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          deleteTimeEntry(entry.id);
        },
      },
    ]);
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

  return (
    <View style={[styles.container, { paddingTop: webTopPadding }]}>
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filterMode === "all" && styles.filterChipActive]}
          onPress={() => setFilterMode("all")}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterChipText, filterMode === "all" && styles.filterChipTextActive]}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterChip, filterMode === "month" && styles.filterChipActive]}
          onPress={() => setFilterMode("month")}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterChipText, filterMode === "month" && styles.filterChipTextActive]}>Monthly</Text>
        </TouchableOpacity>
      </View>

      {filterMode === "month" ? (
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn} activeOpacity={0.7}>
            <Feather name="chevron-left" size={20} color={Colors.light.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowMonthPicker(true)} activeOpacity={0.7}>
            <Text style={styles.monthNavText}>
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={nextMonth} style={styles.monthNavBtn} activeOpacity={0.7}>
            <Feather name="chevron-right" size={20} color={Colors.light.text} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Feather name="clock" size={18} color={Colors.light.primary} />
          <Text style={styles.statValue}>{formatDuration(totalBillableMinutes)}</Text>
          <Text style={styles.statLabel}>Billable</Text>
        </View>
        <View style={styles.statCard}>
          <Feather name="dollar-sign" size={18} color={Colors.light.success} />
          <Text style={styles.statValue}>${totalAmount.toFixed(2)}</Text>
          <Text style={styles.statLabel}>Earned</Text>
        </View>
        <View style={styles.statCard}>
          <Feather name="file-text" size={18} color={Colors.light.warning} />
          <Text style={styles.statValue}>{filteredEntries.length}</Text>
          <Text style={styles.statLabel}>Entries</Text>
        </View>
      </View>

      {totalExpenses > 0 ? (
        <View style={styles.expensesBanner}>
          <Feather name="credit-card" size={14} color={Colors.light.primary} />
          <Text style={styles.expensesBannerText}>
            Expenses: ${totalExpenses.toFixed(2)}
          </Text>
        </View>
      ) : null}

      <FlatList
        data={filteredEntries}
        keyExtractor={(item) => item.id}
        scrollEnabled={filteredEntries.length > 0}
        contentContainerStyle={[
          styles.listContent,
          filteredEntries.length === 0 && styles.emptyContainer,
        ]}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.entryCard}
            onLongPress={() => handleDeleteEntry(item)}
            activeOpacity={0.9}
          >
            <View style={styles.entryHeader}>
              <View style={styles.entryClientRow}>
                <View style={styles.entryAvatar}>
                  <Text style={styles.entryAvatarText}>{getClientName(item.client_id).charAt(0)}</Text>
                </View>
                <View>
                  <Text style={styles.entryClient}>{getClientName(item.client_id)}</Text>
                  <Text style={styles.entryDate}>{formatDate(item.start_time)}</Text>
                </View>
              </View>
              <Text style={styles.entryAmount}>${item.total_amount.toFixed(2)}</Text>
            </View>
            <View style={styles.entryDetails}>
              <View style={styles.entryDetailItem}>
                <Feather name="clock" size={13} color={Colors.light.textTertiary} />
                <Text style={styles.entryDetailText}>{formatTimeRange(item.start_time, item.end_time)}</Text>
              </View>
              <View style={styles.entryDetailItem}>
                <Feather name="activity" size={13} color={Colors.light.textTertiary} />
                <Text style={styles.entryDetailText}>
                  {formatDuration(item.billable_minutes)} billed @ ${getClientRate(item.client_id).toFixed(0)}/hr
                </Text>
              </View>
            </View>
            {item.expenses > 0 || item.travel_time_minutes > 0 ? (
              <View style={styles.entryExtras}>
                {item.expenses > 0 ? (
                  <View style={styles.extraBadge}>
                    <Feather name="dollar-sign" size={11} color={Colors.light.primary} />
                    <Text style={styles.extraBadgeText}>${item.expenses.toFixed(2)}</Text>
                  </View>
                ) : null}
                {item.travel_time_minutes > 0 ? (
                  <View style={styles.extraBadge}>
                    <Feather name="navigation" size={11} color={Colors.light.primary} />
                    <Text style={styles.extraBadgeText}>{item.travel_time_minutes}m travel</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            {item.notes ? (
              <View style={styles.notesRow}>
                <Feather name="message-square" size={13} color={Colors.light.textTertiary} />
                <Text style={styles.notesText} numberOfLines={2}>{item.notes}</Text>
              </View>
            ) : null}
            {item.pauses && item.pauses.length > 0 ? (
              <View style={styles.pauseBadge}>
                <Feather name="pause-circle" size={12} color={Colors.light.warning} />
                <Text style={styles.pauseBadgeText}>
                  {item.pauses.length} pause{item.pauses.length !== 1 ? "s" : ""}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="inbox" size={48} color={Colors.light.textTertiary} />
            <Text style={styles.emptyTitle}>No Time Entries</Text>
            <Text style={styles.emptySubtext}>
              {filterMode === "month"
                ? `No entries for ${MONTH_NAMES[selectedMonth]} ${selectedYear}`
                : "Start tracking time to see your summary here"}
            </Text>
          </View>
        }
      />

      {filteredEntries.length > 0 ? (
        <TouchableOpacity
          style={[styles.exportFab, { bottom: insets.bottom + (Platform.OS === "web" ? 34 : 80) }]}
          onPress={handleExport}
          activeOpacity={0.8}
          disabled={exporting}
        >
          <Feather name="download" size={20} color="#fff" />
        </TouchableOpacity>
      ) : null}

      <Modal visible={showMonthPicker} animationType="fade" transparent>
        <TouchableOpacity
          style={styles.pickerOverlay}
          activeOpacity={1}
          onPress={() => setShowMonthPicker(false)}
        >
          <View style={styles.pickerCard}>
            <View style={styles.pickerYearRow}>
              <TouchableOpacity onPress={() => setSelectedYear((y) => y - 1)}>
                <Feather name="chevron-left" size={20} color={Colors.light.text} />
              </TouchableOpacity>
              <Text style={styles.pickerYear}>{selectedYear}</Text>
              <TouchableOpacity onPress={() => setSelectedYear((y) => y + 1)}>
                <Feather name="chevron-right" size={20} color={Colors.light.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.pickerGrid}>
              {MONTH_NAMES.map((m, i) => {
                const isActive = i === selectedMonth;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pickerMonth, isActive && styles.pickerMonthActive]}
                    onPress={() => {
                      setSelectedMonth(i);
                      setShowMonthPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.pickerMonthText, isActive && styles.pickerMonthTextActive]}>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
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
    backgroundColor: Colors.light.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  filterChipActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  filterChipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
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
    backgroundColor: Colors.light.surfaceSecondary,
  },
  monthNavText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statValue: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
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
    backgroundColor: Colors.light.primaryLight,
    borderRadius: 10,
  },
  expensesBannerText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primaryDark,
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
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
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
    backgroundColor: Colors.light.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  entryAvatarText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primary,
  },
  entryClient: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  entryDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
    marginTop: 1,
  },
  entryAmount: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.light.success,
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
    color: Colors.light.textSecondary,
  },
  entryExtras: {
    flexDirection: "row",
    gap: 8,
  },
  extraBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  extraBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primaryDark,
  },
  notesRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.light.borderLight,
  },
  notesText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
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
    color: Colors.light.warning,
  },
  emptyState: {
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
    marginTop: 4,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
    textAlign: "center",
  },
  exportFab: {
    position: "absolute",
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.light.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: Colors.light.overlay,
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  pickerCard: {
    backgroundColor: Colors.light.surface,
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
    color: Colors.light.text,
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
    backgroundColor: Colors.light.surfaceSecondary,
  },
  pickerMonthActive: {
    backgroundColor: Colors.light.primary,
  },
  pickerMonthText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  pickerMonthTextActive: {
    color: "#fff",
    fontFamily: "Inter_600SemiBold",
  },
});
