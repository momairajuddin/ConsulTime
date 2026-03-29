import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import ClientSelector from "@/components/ClientSelector";
import ManualTimeModal from "@/components/ManualTimeModal";
import NotesModal, { type NotesSubmitData } from "@/components/NotesModal";
import { useTimer } from "@/contexts/TimerContext";
import { useClients } from "@/contexts/ClientsContext";
import {
  roundStartDown,
  roundEndUp,
  calculateBillableMinutes,
  calculateTotalAmount,
} from "@/lib/billing";

export default function HomeScreen() {
  const router = useRouter();
  const { timerState, selectClient, startTimer, addTimeEntry, predefinedNotes } = useTimer();
  const { clients } = useClients();
  const { colors } = useTheme();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualData, setManualData] = useState<{
    roundedStart: Date;
    roundedEnd: Date;
    actualMinutes: number;
    billableMinutes: number;
  } | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleStartTimer = () => {
    if (!timerState.selectedClient) {
      Alert.alert("Select Client", "Please select a client before starting the timer.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    startTimer();
    router.push("/timer");
  };

  const handleSpecifyTime = () => {
    if (!timerState.selectedClient) {
      Alert.alert("Select Client", "Please select a client before specifying time.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowManualModal(true);
  };

  const handleManualSubmit = (startTime: Date, endTime: Date) => {
    const client = timerState.selectedClient;
    if (!client) return;

    const roundedStart = roundStartDown(startTime);
    const roundedEnd = roundEndUp(endTime);
    const actualMs = roundedEnd.getTime() - roundedStart.getTime();
    const actualMinutes = Math.max(1, Math.round(actualMs / 60000));
    const billableMinutes = calculateBillableMinutes(actualMinutes);

    setShowManualModal(false);
    setManualData({ roundedStart, roundedEnd, actualMinutes, billableMinutes });
  };

  const handleManualNotesSave = (data: NotesSubmitData) => {
    if (!manualData) return;
    const finalClient = data.selectedClient;
    const totalAmount = calculateTotalAmount(manualData.billableMinutes, finalClient.hourly_rate);

    addTimeEntry({
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      client_id: finalClient.id,
      service_id: null,
      start_time: manualData.roundedStart.toISOString(),
      end_time: manualData.roundedEnd.toISOString(),
      duration_minutes: manualData.actualMinutes,
      billable_minutes: manualData.billableMinutes,
      total_amount: totalAmount + data.expenses,
      notes: data.notes,
      travel_time_minutes: data.travelTimeMinutes,
      expenses: data.expenses,
      pauses: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    setManualData(null);
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    selectClient(null);
  };

  const webTopPadding = Platform.OS === "web" ? 67 : 0;
  const client = timerState.selectedClient;

  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[s.container, { paddingTop: webTopPadding }]}>
      <View style={s.dateTimeSection}>
        <Text style={s.dateText}>{formatDate(currentTime)}</Text>
        <Text style={s.timeText}>{formatTime(currentTime)}</Text>
      </View>

      <View style={s.selectorSection}>
        <Text style={s.sectionLabel}>Client</Text>
        <ClientSelector
          clients={clients}
          selectedClient={client}
          onSelect={selectClient}
        />
      </View>

      {client != null ? (
        <View style={s.clientInfoCard}>
          <View style={s.clientInfoRow}>
            <Feather name="dollar-sign" size={16} color={colors.primary} />
            <Text style={s.clientInfoText}>
              ${client.hourly_rate?.toFixed(2) ?? "0.00"}/hr
            </Text>
          </View>
          {client.address ? (
            <View style={s.clientInfoRow}>
              <Feather name="map-pin" size={16} color={colors.textSecondary} />
              <Text style={s.clientInfoSubtext}>{client.address}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={s.buttonsSection}>
        <TouchableOpacity
          style={[s.button, s.startButton]}
          onPress={handleStartTimer}
          activeOpacity={0.8}
          testID="start-timer-btn"
        >
          <Feather name="play" size={22} color="#fff" />
          <Text style={s.startButtonText}>Start Timer</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.button, s.specifyButton]}
          onPress={handleSpecifyTime}
          activeOpacity={0.8}
          testID="specify-time-btn"
        >
          <Feather name="clock" size={22} color={colors.primary} />
          <Text style={s.specifyButtonText}>Specify Time</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.button, s.cancelButton]}
          onPress={handleCancel}
          activeOpacity={0.8}
          testID="cancel-btn"
        >
          <Feather name="x" size={22} color={colors.cancel} />
          <Text style={s.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <ManualTimeModal
        visible={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSubmit={handleManualSubmit}
      />

      {manualData != null && client != null ? (
        <NotesModal
          visible
          onClose={() => setManualData(null)}
          onSubmit={handleManualNotesSave}
          predefinedNotes={predefinedNotes}
          roundedStart={manualData.roundedStart}
          roundedEnd={manualData.roundedEnd}
          actualMinutes={manualData.actualMinutes}
          billableMinutes={manualData.billableMinutes}
          hourlyRate={client.hourly_rate}
          client={client}
          clients={clients}
          allowClientSwitch
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
    },
    dateTimeSection: {
      alignItems: "center",
      paddingTop: 24,
      paddingBottom: 28,
    },
    dateText: {
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: colors.textSecondary,
      marginBottom: 4,
    },
    timeText: {
      fontSize: 48,
      fontFamily: "Inter_700Bold",
      color: colors.text,
      letterSpacing: -1,
    },
    selectorSection: {
      gap: 8,
      marginBottom: 12,
    },
    sectionLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginLeft: 4,
    },
    clientInfoCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      gap: 8,
      borderWidth: 1,
      borderColor: colors.borderLight,
      marginBottom: 8,
    },
    clientInfoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    clientInfoText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    clientInfoSubtext: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      flex: 1,
    },
    buttonsSection: {
      flex: 1,
      justifyContent: "center",
      gap: 14,
      paddingBottom: 40,
    },
    button: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      paddingVertical: 20,
      gap: 10,
    },
    startButton: {
      backgroundColor: colors.primary,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
    },
    startButtonText: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
    specifyButton: {
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.primary + "30",
    },
    specifyButtonText: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    cancelButton: {
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelButtonText: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.cancel,
    },
  });
