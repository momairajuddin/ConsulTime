import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  TextInput,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useTimer } from "@/contexts/TimerContext";
import { useClients } from "@/contexts/ClientsContext";
import { useLocation } from "@/contexts/LocationContext";
import { formatElapsedSeconds, calculateTotalAmount } from "@/lib/billing";
import NotesModal, { type NotesSubmitData } from "@/components/NotesModal";

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const {
    timerState,
    selectClient,
    pauseTimer,
    resumeTimer,
    stopTimer,
    resetTimer,
    extendTimer,
    timerLimitEvent,
    clearTimerLimitEvent,
    addTimeEntry,
    predefinedNotes,
  } = useTimer();
  const { clients } = useClients();
  const { geofenceTriggered, clearGeofenceTriggered, setActiveTimerClient } = useLocation();
  const { subscription, upgradeTier } = useAuth();
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallUpgrading, setPaywallUpgrading] = useState(false);
  const [pendingEntry, setPendingEntry] = useState<any>(null);

  const [showPauseReasonModal, setShowPauseReasonModal] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [showClientSwitcher, setShowClientSwitcher] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);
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

  useEffect(() => {
    setActiveTimerClient(client ?? null, timerState.isRunning, timerState.isPaused);
  }, [client, timerState.isRunning, timerState.isPaused, setActiveTimerClient]);

  useEffect(() => {
    if (geofenceTriggered === "paused") {
      clearGeofenceTriggered();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const result = stopTimer();
      if (result && client) {
        setNotesModalData({
          roundedStart: result.roundedStart,
          roundedEnd: result.roundedEnd,
          actualMinutes: result.actualMinutes,
          billableMinutes: result.billableMinutes,
          pauses: result.pauses,
        });
      }
    }
  }, [geofenceTriggered]);

  const handleGeofenceStop = () => {
    clearGeofenceTriggered();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const result = stopTimer();
    if (result && client) {
      setNotesModalData({
        roundedStart: result.roundedStart,
        roundedEnd: result.roundedEnd,
        actualMinutes: result.actualMinutes,
        billableMinutes: result.billableMinutes,
        pauses: result.pauses,
      });
    }
  };

  const handleGeofenceDismiss = () => {
    clearGeofenceTriggered();
  };

  const handlePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowPauseReasonModal(true);
  };

  const confirmPause = () => {
    if (!pauseReason.trim()) return;
    pauseTimer(pauseReason.trim());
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
    setShowStopConfirm(true);
  };

  const confirmStop = () => {
    setShowStopConfirm(false);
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

  const handleNotesSave = async (data: NotesSubmitData) => {
    if (!notesModalData) return;
    const finalClient = data.selectedClient;
    const totalAmount = calculateTotalAmount(notesModalData.billableMinutes, finalClient.hourly_rate);

    const entry = {
      client_id: finalClient.id,
      service_id: data.selectedService?.id || null,
      start_time: notesModalData.roundedStart.toISOString(),
      end_time: notesModalData.roundedEnd.toISOString(),
      duration_minutes: notesModalData.actualMinutes,
      billable_minutes: notesModalData.billableMinutes,
      total_amount: totalAmount + data.expenses,
      notes: data.notes,
      travel_time_minutes: data.travelTimeMinutes,
      expenses: data.expenses,
      pauses: notesModalData.pauses,
    };
    const result = await addTimeEntry(entry);
    setNotesModalData(null);
    if (result.subscriptionLimit) {
      setPendingEntry(entry);
      setShowPaywall(true);
    } else if (result.success) {
      router.replace("/(tabs)");
    }
  };

  const handleNotesClose = () => {
    setNotesModalData(null);
    router.replace("/(tabs)");
  };

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const handleLimitExtend = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    extendTimer();
  };

  const handleLimitStop = () => {
    clearTimerLimitEvent();
    confirmStop();
  };

  const handleMidnightStop = () => {
    clearTimerLimitEvent();
    confirmStop();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowCancelConfirm(true);
  };

  const confirmCancel = () => {
    setShowCancelConfirm(false);
    resetTimer();
    router.replace("/(tabs)");
  };

  const webTopPadding = Platform.OS === "web" ? 67 : 0;

  const statusColor = timerState.isPaused ? colors.warning : colors.success;
  const statusLabel = timerState.isPaused ? "Paused" : "Running";
  const ringBorderColor = timerState.isPaused ? colors.warning : colors.primary;

  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[s.container, { paddingTop: insets.top + webTopPadding }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Timer</Text>
        <View style={{ width: 24 }} />
      </View>

      {client != null ? (
        <TouchableOpacity
          style={s.clientBadge}
          onPress={() => setShowClientSwitcher(true)}
          activeOpacity={0.7}
        >
          <Feather name="user" size={16} color={colors.primary} />
          <Text style={s.clientBadgeText}>{client.name}</Text>
          <Feather name="chevron-down" size={14} color={colors.primaryDark} />
        </TouchableOpacity>
      ) : null}

      <View style={s.timerSection}>
        <View style={[s.timerRing, { borderColor: ringBorderColor }]}>
          <Text style={s.timerText}>{formatElapsedSeconds(timerState.elapsedSeconds)}</Text>
          <View style={s.statusRow}>
            <View style={[s.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[s.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
        {timerState.startTime != null ? (
          <Text style={s.startedAt}>
            Started at{" "}
            {new Date(timerState.startTime).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </Text>
        ) : null}
        {timerState.pauses.length > 0 ? (
          <Text style={s.pauseCount}>
            {timerState.pauses.length} pause{timerState.pauses.length !== 1 ? "s" : ""}
          </Text>
        ) : null}
      </View>

      <View style={[s.buttonsSection, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}>
        {timerState.isPaused ? (
          <TouchableOpacity style={s.resumeButton} onPress={handleResume} activeOpacity={0.8} testID="resume-timer-btn">
            <Feather name="play" size={22} color="#fff" />
            <Text style={s.resumeButtonText}>Resume</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={s.pauseButton} onPress={handlePause} activeOpacity={0.8} testID="pause-timer-btn">
            <Feather name="pause" size={22} color={colors.warning} />
            <Text style={s.pauseButtonText}>Pause</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={s.stopButton} onPress={handleStop} activeOpacity={0.8} testID="stop-timer-btn">
          <Feather name="square" size={22} color="#fff" />
          <Text style={s.stopButtonText}>Stop & Save</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.cancelTimerButton} onPress={handleCancel} activeOpacity={0.8} testID="cancel-timer-btn">
          <Feather name="x" size={22} color={colors.error} />
          <Text style={s.cancelTimerText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showPauseReasonModal} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={s.pauseModal}>
            <Text style={s.pauseModalTitle}>Pause Timer</Text>
            <Text style={s.pauseModalSubtitle}>Reason (required)</Text>
            <TextInput
              style={s.pauseInput}
              value={pauseReason}
              onChangeText={setPauseReason}
              placeholder="e.g. Break, Phone call..."
              placeholderTextColor={colors.textTertiary}
              autoFocus
            />
            <View style={s.pauseModalButtons}>
              <TouchableOpacity style={s.pauseSkipBtn} onPress={() => { setShowPauseReasonModal(false); setPauseReason(""); }} activeOpacity={0.8}>
                <Text style={s.pauseSkipText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.pauseConfirmBtn, !pauseReason.trim() && { opacity: 0.5 }]} onPress={confirmPause} activeOpacity={0.8} disabled={!pauseReason.trim()} accessibilityState={{ disabled: !pauseReason.trim() }}>
                <Text style={s.pauseConfirmText}>Pause</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showClientSwitcher} animationType="slide" presentationStyle="pageSheet">
        <View style={[s.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={s.switchHeader}>
            <TouchableOpacity onPress={() => setShowClientSwitcher(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Switch Client</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={s.switchList}>
            {clients.map((c) => {
              const isActive = c.id === client?.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[s.switchItem, isActive && s.switchItemActive]}
                  onPress={() => handleSwitchClient(c)}
                  activeOpacity={0.7}
                >
                  <View style={[s.switchAvatar, isActive && s.switchAvatarActive]}>
                    <Text style={[s.switchAvatarText, isActive && s.switchAvatarTextActive]}>
                      {c.name.charAt(0)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.switchName, isActive && s.switchNameActive]}>{c.name}</Text>
                    <Text style={s.switchRate}>${c.hourly_rate.toFixed(2)}/hr</Text>
                  </View>
                  {isActive ? <Feather name="check-circle" size={20} color={colors.primary} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal visible={showStopConfirm} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={s.pauseModal}>
            <Text style={s.pauseModalTitle}>Stop Timer</Text>
            <Text style={s.pauseModalSubtitle}>Are you sure you want to stop the timer?</Text>
            <View style={s.pauseModalButtons}>
              <TouchableOpacity style={s.pauseSkipBtn} onPress={() => setShowStopConfirm(false)} activeOpacity={0.8}>
                <Text style={s.pauseSkipText}>No</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.pauseConfirmBtn, { backgroundColor: colors.error }]} onPress={confirmStop} activeOpacity={0.8}>
                <Text style={s.pauseConfirmText}>Yes, Stop</Text>
              </TouchableOpacity>
            </View>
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

      <Modal visible={showCancelConfirm} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={s.pauseModal}>
            <Text style={s.pauseModalTitle}>Cancel Timer</Text>
            <Text style={s.pauseModalSubtitle}>Are you sure you want to cancel without saving?</Text>
            <View style={s.pauseModalButtons}>
              <TouchableOpacity style={s.pauseSkipBtn} onPress={() => setShowCancelConfirm(false)} activeOpacity={0.8}>
                <Text style={s.pauseSkipText}>Keep Running</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.pauseConfirmBtn, { backgroundColor: colors.error }]} onPress={confirmCancel} activeOpacity={0.8}>
                <Text style={s.pauseConfirmText}>Cancel Timer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={timerLimitEvent?.type === "limit_reached"} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.pauseModal, { gap: 12, maxWidth: 360 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 6, backgroundColor: colors.warningLight ?? "#FEF3C7", justifyContent: "center", alignItems: "center", alignSelf: "center" }}>
              <Feather name="clock" size={32} color={colors.warning} />
            </View>
            <Text style={[s.pauseModalTitle, { textAlign: "center" }]}>Timer Limit Reached</Text>
            <Text style={[s.pauseModalSubtitle, { textAlign: "center" }]}>
              {timerLimitEvent?.type === "limit_reached" && timerLimitEvent.canExtend
                ? `Your timer has reached ${timerState.timerLimitHours} hours. Would you like to extend by ${timerLimitEvent.nextExtensionHours} more hour${timerLimitEvent.nextExtensionHours !== 1 ? "s" : ""} or stop now?`
                : `Your timer has reached its maximum duration of ${timerState.timerLimitHours} hours. Please stop and finalize your time entry.`}
            </Text>
            {timerLimitEvent?.type === "limit_reached" && timerLimitEvent.canExtend ? (
              <TouchableOpacity
                style={[s.pauseConfirmBtn, { backgroundColor: colors.primary, width: "100%" }]}
                onPress={handleLimitExtend}
                activeOpacity={0.8}
              >
                <Text style={s.pauseConfirmText}>
                  Extend {timerLimitEvent.nextExtensionHours} Hour{timerLimitEvent.nextExtensionHours !== 1 ? "s" : ""}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.error, width: "100%" }]}
              onPress={handleLimitStop}
              activeOpacity={0.8}
            >
              <Text style={s.pauseConfirmText}>Stop Timer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={timerLimitEvent?.type === "midnight_stop"} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.pauseModal, { gap: 12, maxWidth: 360 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 6, backgroundColor: "#312E81", justifyContent: "center", alignItems: "center", alignSelf: "center" }}>
              <Feather name="moon" size={32} color="#818CF8" />
            </View>
            <Text style={[s.pauseModalTitle, { textAlign: "center" }]}>Midnight Reached</Text>
            <Text style={[s.pauseModalSubtitle, { textAlign: "center" }]}>
              The timer has crossed midnight. Please stop and finalize your time entry for today.
            </Text>
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.primary, width: "100%" }]}
              onPress={handleMidnightStop}
              activeOpacity={0.8}
            >
              <Text style={s.pauseConfirmText}>Stop & Finalize</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={geofenceTriggered === "running"} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.pauseModal, { gap: 12, maxWidth: 360 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 6, backgroundColor: "#FEE2E2", justifyContent: "center", alignItems: "center", alignSelf: "center" }}>
              <Feather name="map-pin" size={32} color={colors.error} />
            </View>
            <Text style={[s.pauseModalTitle, { textAlign: "center" }]}>Too Far From Client</Text>
            <Text style={[s.pauseModalSubtitle, { textAlign: "center" }]}>
              You are more than 500 feet away from {clientName}'s location. Would you like to stop the timer?
            </Text>
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.error, width: "100%" }]}
              onPress={handleGeofenceStop}
              activeOpacity={0.8}
            >
              <Text style={s.pauseConfirmText}>Stop Timer</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.surfaceSecondary, width: "100%" }]}
              onPress={handleGeofenceDismiss}
              activeOpacity={0.8}
            >
              <Text style={[s.pauseConfirmText, { color: colors.text }]}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showPaywall} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.pauseModal, { gap: 12, maxWidth: 360 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 6, backgroundColor: colors.primaryLight, justifyContent: "center", alignItems: "center", alignSelf: "center" }}>
              <Feather name="lock" size={32} color={colors.primary} />
            </View>
            <Text style={[s.pauseModalTitle, { textAlign: "center" }]}>Entry Limit Reached</Text>
            <Text style={[s.pauseModalSubtitle, { textAlign: "center" }]}>
              You've used all 10 free entries this month. Upgrade to Pro for unlimited time tracking.
            </Text>
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.primary, width: "100%" }]}
              activeOpacity={0.8}
              disabled={paywallUpgrading}
              onPress={async () => {
                setPaywallUpgrading(true);
                try {
                  await upgradeTier("monthly");
                  if (pendingEntry) { await addTimeEntry(pendingEntry); setPendingEntry(null); }
                  setShowPaywall(false); router.replace("/(tabs)");
                } catch {}
                setPaywallUpgrading(false);
              }}
            >
              {paywallUpgrading ? <ActivityIndicator color="#fff" /> : <Text style={s.pauseConfirmText}>Upgrade Monthly — $19.99/mo</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.pauseConfirmBtn, { backgroundColor: colors.primary, width: "100%", opacity: 0.9 }]}
              activeOpacity={0.8}
              disabled={paywallUpgrading}
              onPress={async () => {
                setPaywallUpgrading(true);
                try {
                  await upgradeTier("yearly");
                  if (pendingEntry) { await addTimeEntry(pendingEntry); setPendingEntry(null); }
                  setShowPaywall(false); router.replace("/(tabs)");
                } catch {}
                setPaywallUpgrading(false);
              }}
            >
              {paywallUpgrading ? <ActivityIndicator color="#fff" /> : <Text style={s.pauseConfirmText}>Upgrade Yearly — $199/yr (Save $40)</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.pauseSkipBtn, { width: "100%" }]}
              onPress={() => { setShowPaywall(false); setPendingEntry(null); router.replace("/(tabs)"); }}
              activeOpacity={0.8}
            >
              <Text style={s.pauseSkipText}>Not Now</Text>
            </TouchableOpacity>
          </View>
        </View>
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
      color: colors.text,
    },
    clientBadge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "center",
      backgroundColor: colors.primaryLight,
      borderRadius: 4,
      paddingHorizontal: 16,
      paddingVertical: 8,
      gap: 8,
    },
    clientBadgeText: {
      fontSize: 15,
      fontFamily: "Inter_500Medium",
      color: colors.primaryDark,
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
      borderRadius: 6,
      borderWidth: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 20,
      elevation: 4,
    },
    timerText: {
      fontSize: 48,
      fontFamily: "Inter_700Bold",
      color: colors.text,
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
      color: colors.textSecondary,
    },
    pauseCount: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textTertiary,
    },
    buttonsSection: {
      paddingHorizontal: 20,
      gap: 10,
    },
    pauseButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.warningLight,
      borderRadius: 4,
      paddingVertical: 18,
      gap: 10,
      borderWidth: 1,
      borderColor: colors.warning + "40",
    },
    pauseButtonText: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: colors.warning,
    },
    resumeButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.success,
      borderRadius: 4,
      paddingVertical: 18,
      gap: 10,
      shadowColor: colors.success,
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
      backgroundColor: colors.primary,
      borderRadius: 4,
      paddingVertical: 18,
      gap: 10,
      shadowColor: colors.primary,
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
      backgroundColor: colors.errorLight,
      borderRadius: 4,
      paddingVertical: 16,
      gap: 10,
    },
    cancelTimerText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.error,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: "center",
      paddingHorizontal: 30,
    },
    pauseModal: {
      backgroundColor: colors.surface,
      borderRadius: 6,
      padding: 24,
      gap: 14,
    },
    pauseModalTitle: {
      fontSize: 20,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
      textAlign: "center",
    },
    pauseModalSubtitle: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
    },
    pauseInput: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 4,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      fontFamily: "Inter_400Regular",
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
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
      borderRadius: 4,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pauseSkipText: {
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: colors.textSecondary,
    },
    pauseConfirmBtn: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      borderRadius: 4,
      backgroundColor: colors.warning,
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
      borderBottomColor: colors.borderLight,
    },
    switchList: {
      padding: 16,
      gap: 8,
    },
    switchItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 4,
      padding: 14,
      gap: 12,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    switchItemActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    switchAvatar: {
      width: 40,
      height: 40,
      borderRadius: 4,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    switchAvatarActive: {
      backgroundColor: colors.primary,
    },
    switchAvatarText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.textSecondary,
    },
    switchAvatarTextActive: {
      color: "#fff",
    },
    switchName: {
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: colors.text,
    },
    switchNameActive: {
      fontFamily: "Inter_600SemiBold",
      color: colors.primaryDark,
    },
    switchRate: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      marginTop: 2,
    },
  });
