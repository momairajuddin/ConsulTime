import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useTimer } from "@/contexts/TimerContext";
import { useClients } from "@/contexts/ClientsContext";
import { formatElapsedSeconds, calculateTotalAmount } from "@/lib/billing";
import NotesModal, { type NotesSubmitData } from "@/components/NotesModal";

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    timerState,
    selectClient,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    addTimeEntry,
    predefinedNotes,
  } = useTimer();
  const { clients } = useClients();

  const [showPauseReasonModal, setShowPauseReasonModal] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [showClientSwitcher, setShowClientSwitcher] = useState(false);
  const [notesModalData, setNotesModalData] = useState<{
    roundedStart: Date;
    roundedEnd: Date;
    actualMinutes: number;
    billableMinutes: number;
    pauses: { pausedAt: string; resumedAt: string | null; reason: string | null }[];
  } | null>(null);

  const client = timerState.selectedClient;
  const clientName = client?.name ?? "Unknown";
  const hourlyRate = client?.hourly_rate ?? 0;

  const handlePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowPauseReasonModal(true);
  };

  const confirmPause = () => {
    pauseTimer(pauseReason.trim() || undefined);
    setShowPauseReasonModal(false);
    setPauseReason("");
  };

  const skipReasonAndPause = () => {
    pauseTimer();
    setShowPauseReasonModal(false);
    setPauseReason("");
  };

  const handleResume = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resumeTimer();
  };

  const handleSwitchClient = (newClient: typeof client) => {
    if (newClient) {
      selectClient(newClient);
    }
    setShowClientSwitcher(false);
  };

  const handleStop = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const result = stopTimer();
    if (result && client) {
      setNotesModalData({
        roundedStart: result.roundedStart,
        roundedEnd: result.roundedEnd,
        actualMinutes: result.actualMinutes,
        billableMinutes: result.billableMinutes,
        pauses: result.pauses,
      });
    } else {
      router.back();
    }
  };

  const handleNotesSave = (data: NotesSubmitData) => {
    if (!notesModalData) return;
    const finalClient = data.selectedClient;
    const totalAmount = calculateTotalAmount(notesModalData.billableMinutes, finalClient.hourly_rate);

    addTimeEntry({
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      client_id: finalClient.id,
      service_id: null,
      start_time: notesModalData.roundedStart.toISOString(),
      end_time: notesModalData.roundedEnd.toISOString(),
      duration_minutes: notesModalData.actualMinutes,
      billable_minutes: notesModalData.billableMinutes,
      total_amount: totalAmount + data.expenses,
      notes: data.notes,
      travel_time_minutes: data.travelTimeMinutes,
      expenses: data.expenses,
      pauses: notesModalData.pauses,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    setNotesModalData(null);
    router.back();
  };

  const handleNotesClose = () => {
    setNotesModalData(null);
    router.back();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert("Cancel Timer", "Are you sure you want to cancel without saving?", [
      { text: "Keep Running", style: "cancel" },
      {
        text: "Cancel Timer",
        style: "destructive",
        onPress: () => {
          resetTimer();
          router.back();
        },
      },
    ]);
  };

  const webTopPadding = Platform.OS === "web" ? 67 : 0;

  const statusColor = timerState.isPaused ? Colors.light.warning : Colors.light.success;
  const statusLabel = timerState.isPaused ? "Paused" : "Running";
  const ringBorderColor = timerState.isPaused ? Colors.light.warning : Colors.light.primary;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopPadding }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={24} color={Colors.light.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Timer</Text>
        <View style={{ width: 24 }} />
      </View>

      {client != null ? (
        <TouchableOpacity
          style={styles.clientBadge}
          onPress={() => setShowClientSwitcher(true)}
          activeOpacity={0.7}
        >
          <Feather name="user" size={16} color={Colors.light.primary} />
          <Text style={styles.clientBadgeText}>{client.name}</Text>
          <Feather name="chevron-down" size={14} color={Colors.light.primaryDark} />
        </TouchableOpacity>
      ) : null}

      <View style={styles.timerSection}>
        <View style={[styles.timerRing, { borderColor: ringBorderColor }]}>
          <Text style={styles.timerText}>{formatElapsedSeconds(timerState.elapsedSeconds)}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
        {timerState.startTime != null ? (
          <Text style={styles.startedAt}>
            Started at{" "}
            {new Date(timerState.startTime).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </Text>
        ) : null}
        {timerState.pauses.length > 0 ? (
          <Text style={styles.pauseCount}>
            {timerState.pauses.length} pause{timerState.pauses.length !== 1 ? "s" : ""}
          </Text>
        ) : null}
      </View>

      <View style={[styles.buttonsSection, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}>
        {timerState.isPaused ? (
          <TouchableOpacity style={styles.resumeButton} onPress={handleResume} activeOpacity={0.8} testID="resume-timer-btn">
            <Feather name="play" size={22} color="#fff" />
            <Text style={styles.resumeButtonText}>Resume</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.pauseButton} onPress={handlePause} activeOpacity={0.8} testID="pause-timer-btn">
            <Feather name="pause" size={22} color={Colors.light.warning} />
            <Text style={styles.pauseButtonText}>Pause</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.stopButton} onPress={handleStop} activeOpacity={0.8} testID="stop-timer-btn">
          <Feather name="square" size={22} color="#fff" />
          <Text style={styles.stopButtonText}>Stop & Save</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelTimerButton} onPress={handleCancel} activeOpacity={0.8} testID="cancel-timer-btn">
          <Feather name="x" size={22} color={Colors.light.error} />
          <Text style={styles.cancelTimerText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showPauseReasonModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.pauseModal}>
            <Text style={styles.pauseModalTitle}>Pause Timer</Text>
            <Text style={styles.pauseModalSubtitle}>Reason (optional)</Text>
            <TextInput
              style={styles.pauseInput}
              value={pauseReason}
              onChangeText={setPauseReason}
              placeholder="e.g. Break, Phone call..."
              placeholderTextColor={Colors.light.textTertiary}
              autoFocus
            />
            <View style={styles.pauseModalButtons}>
              <TouchableOpacity style={styles.pauseSkipBtn} onPress={skipReasonAndPause} activeOpacity={0.8}>
                <Text style={styles.pauseSkipText}>Skip</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pauseConfirmBtn} onPress={confirmPause} activeOpacity={0.8}>
                <Text style={styles.pauseConfirmText}>Pause</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showClientSwitcher} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={styles.switchHeader}>
            <TouchableOpacity onPress={() => setShowClientSwitcher(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={Colors.light.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Switch Client</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={styles.switchList}>
            {clients.map((c) => {
              const isActive = c.id === client?.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.switchItem, isActive && styles.switchItemActive]}
                  onPress={() => handleSwitchClient(c)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.switchAvatar, isActive && styles.switchAvatarActive]}>
                    <Text style={[styles.switchAvatarText, isActive && styles.switchAvatarTextActive]}>
                      {c.name.charAt(0)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.switchName, isActive && styles.switchNameActive]}>{c.name}</Text>
                    <Text style={styles.switchRate}>${c.hourly_rate.toFixed(2)}/hr</Text>
                  </View>
                  {isActive ? <Feather name="check-circle" size={20} color={Colors.light.primary} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {notesModalData != null && client != null ? (
        <NotesModal
          visible
          onClose={handleNotesClose}
          onSubmit={handleNotesSave}
          predefinedNotes={predefinedNotes}
          roundedStart={notesModalData.roundedStart}
          roundedEnd={notesModalData.roundedEnd}
          actualMinutes={notesModalData.actualMinutes}
          billableMinutes={notesModalData.billableMinutes}
          hourlyRate={hourlyRate}
          client={client}
          clients={clients}
          allowClientSwitch
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  clientBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: Colors.light.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  clientBadgeText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primaryDark,
  },
  timerSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  timerRing: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.surface,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  timerText: {
    fontSize: 48,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    letterSpacing: -1,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  startedAt: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  pauseCount: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  buttonsSection: {
    paddingHorizontal: 20,
    gap: 10,
  },
  pauseButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.warningLight,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.light.warning + "40",
  },
  pauseButtonText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.warning,
  },
  resumeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.success,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
    shadowColor: Colors.light.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  resumeButtonText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  stopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  stopButtonText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  cancelTimerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.errorLight,
    borderRadius: 16,
    paddingVertical: 16,
    gap: 10,
  },
  cancelTimerText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.error,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.light.overlay,
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  pauseModal: {
    backgroundColor: Colors.light.surface,
    borderRadius: 20,
    padding: 24,
    gap: 14,
  },
  pauseModalTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    textAlign: "center",
  },
  pauseModalSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  pauseInput: {
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  pauseModalButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  pauseSkipBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  pauseSkipText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  pauseConfirmBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.warning,
  },
  pauseConfirmText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  switchHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  switchList: {
    padding: 16,
    gap: 8,
  },
  switchItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  switchItemActive: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.primaryLight,
  },
  switchAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  switchAvatarActive: {
    backgroundColor: Colors.light.primary,
  },
  switchAvatarText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
  },
  switchAvatarTextActive: {
    color: "#fff",
  },
  switchName: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  switchNameActive: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primaryDark,
  },
  switchRate: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
});
