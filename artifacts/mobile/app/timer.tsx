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
import { formatElapsedSeconds, calculateTotalAmount, formatDuration } from "@/lib/billing";
import NotesModal from "@/components/NotesModal";

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    timerState,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    addTimeEntry,
    predefinedNotes,
  } = useTimer();

  const [showPauseReasonModal, setShowPauseReasonModal] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [notesModalData, setNotesModalData] = useState<{
    roundedStart: Date;
    roundedEnd: Date;
    actualMinutes: number;
    billableMinutes: number;
    totalAmount: number;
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

  const handleStop = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const result = stopTimer();
    if (result && client) {
      const totalAmount = calculateTotalAmount(result.billableMinutes, hourlyRate);
      setNotesModalData({
        roundedStart: result.roundedStart,
        roundedEnd: result.roundedEnd,
        actualMinutes: result.actualMinutes,
        billableMinutes: result.billableMinutes,
        totalAmount,
        pauses: result.pauses,
      });
    } else {
      router.back();
    }
  };

  const handleNotesSave = (notes: string) => {
    if (!notesModalData || !client) return;
    addTimeEntry({
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      client_id: client.id,
      service_id: null,
      start_time: notesModalData.roundedStart.toISOString(),
      end_time: notesModalData.roundedEnd.toISOString(),
      duration_minutes: notesModalData.actualMinutes,
      billable_minutes: notesModalData.billableMinutes,
      total_amount: notesModalData.totalAmount,
      notes,
      travel_time_minutes: 0,
      expenses: 0,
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
        <View style={styles.clientBadge}>
          <Feather name="user" size={16} color={Colors.light.primary} />
          <Text style={styles.clientBadgeText}>{client.name}</Text>
        </View>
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

      {notesModalData != null ? (
        <NotesModal
          visible
          onClose={handleNotesClose}
          onSubmit={handleNotesSave}
          predefinedNotes={predefinedNotes}
          roundedStart={notesModalData.roundedStart}
          roundedEnd={notesModalData.roundedEnd}
          actualMinutes={notesModalData.actualMinutes}
          billableMinutes={notesModalData.billableMinutes}
          totalAmount={notesModalData.totalAmount}
          clientName={clientName}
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
});
