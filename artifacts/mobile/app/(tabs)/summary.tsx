import React from "react";
import { View, Text, FlatList, StyleSheet, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useTimer } from "@/contexts/TimerContext";
import { useClients } from "@/contexts/ClientsContext";

export default function SummaryScreen() {
  const { timeEntries } = useTimer();
  const { clients } = useClients();

  const getClientName = (clientId: string) => {
    return clients.find((c) => c.id === clientId)?.name ?? "Unknown";
  };

  const formatDuration = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const totalMinutes = timeEntries.reduce((sum, e) => sum + e.duration_minutes, 0);
  const totalAmount = timeEntries.reduce((sum, e) => sum + e.total_amount, 0);

  const webTopPadding = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { paddingTop: webTopPadding }]}>
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Feather name="clock" size={20} color={Colors.light.primary} />
          <Text style={styles.statValue}>{formatDuration(totalMinutes)}</Text>
          <Text style={styles.statLabel}>Total Time</Text>
        </View>
        <View style={styles.statCard}>
          <Feather name="dollar-sign" size={20} color={Colors.light.success} />
          <Text style={styles.statValue}>${totalAmount.toFixed(2)}</Text>
          <Text style={styles.statLabel}>Total Earned</Text>
        </View>
        <View style={styles.statCard}>
          <Feather name="file-text" size={20} color={Colors.light.warning} />
          <Text style={styles.statValue}>{timeEntries.length}</Text>
          <Text style={styles.statLabel}>Entries</Text>
        </View>
      </View>

      <FlatList
        data={timeEntries}
        keyExtractor={(item) => item.id}
        scrollEnabled={timeEntries.length > 0}
        contentContainerStyle={[
          styles.listContent,
          timeEntries.length === 0 && styles.emptyContainer,
        ]}
        renderItem={({ item }) => (
          <View style={styles.entryCard}>
            <View style={styles.entryHeader}>
              <Text style={styles.entryClient}>{getClientName(item.client_id)}</Text>
              <Text style={styles.entryAmount}>${item.total_amount.toFixed(2)}</Text>
            </View>
            <View style={styles.entryMeta}>
              <View style={styles.entryMetaItem}>
                <Feather name="clock" size={13} color={Colors.light.textTertiary} />
                <Text style={styles.entryMetaText}>{formatDuration(item.duration_minutes)}</Text>
              </View>
              <View style={styles.entryMetaItem}>
                <Feather name="calendar" size={13} color={Colors.light.textTertiary} />
                <Text style={styles.entryMetaText}>{formatDate(item.start_time)}</Text>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="inbox" size={48} color={Colors.light.textTertiary} />
            <Text style={styles.emptyTitle}>No Time Entries</Text>
            <Text style={styles.emptySubtext}>Start tracking time to see your summary here</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statValue: {
    fontSize: 18,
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
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  entryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  entryClient: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  entryAmount: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.light.success,
  },
  entryMeta: {
    flexDirection: "row",
    gap: 16,
  },
  entryMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  entryMetaText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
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
  },
});
