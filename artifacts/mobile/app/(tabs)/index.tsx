import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, Modal, ActivityIndicator, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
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
  const { subscription, upgradeTier, isNewSignup, clearNewSignup } = useAuth();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showManualModal, setShowManualModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallUpgrading, setPaywallUpgrading] = useState(false);
  const [pendingEntry, setPendingEntry] = useState<any>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ visible: boolean; message: string }>({ visible: false, message: "" });
  const [welcomeUpgrading, setWelcomeUpgrading] = useState(false);
  const [welcomeSuccess, setWelcomeSuccess] = useState("");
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
      setSaveFeedback({ visible: true, message: "Please select a client before starting the timer." });
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    startTimer();
    router.push("/timer");
  };

  const handleSpecifyTime = () => {
    if (!timerState.selectedClient) {
      setSaveFeedback({ visible: true, message: "Please select a client before specifying time." });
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

  const handleManualNotesSave = async (data: NotesSubmitData) => {
    if (!manualData) return;
    const finalClient = data.selectedClient;
    const totalAmount = calculateTotalAmount(manualData.billableMinutes, finalClient.hourly_rate);

    const entry = {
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
    };

    const result = await addTimeEntry(entry);

    if (result.subscriptionLimit) {
      setPendingEntry(entry);
      setShowPaywall(true);
    } else if (!result.success) {
      setSaveFeedback({ visible: true, message: "Failed to save entry. Please try again." });
    }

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

      <Modal visible={saveFeedback.visible} animationType="fade" transparent>
        <View style={s.paywallOverlay}>
          <View style={s.paywallBox}>
            <Feather name="alert-circle" size={32} color={colors.primary} />
            <Text style={s.paywallTitle}>Notice</Text>
            <Text style={s.paywallMessage}>{saveFeedback.message}</Text>
            <TouchableOpacity
              style={[s.paywallButton, { backgroundColor: colors.primary }]}
              onPress={() => setSaveFeedback({ visible: false, message: "" })}
              activeOpacity={0.8}
            >
              <Text style={s.paywallButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showPaywall} animationType="fade" transparent>
        <View style={s.paywallOverlay}>
          <View style={s.paywallBox}>
            <View style={s.paywallIcon}>
              <Feather name="lock" size={32} color={colors.primary} />
            </View>
            <Text style={s.paywallTitle}>Entry Limit Reached</Text>
            <Text style={s.paywallMessage}>
              You've used all 10 free entries this month. Upgrade to Pro for unlimited time tracking.
            </Text>

            <TouchableOpacity
              style={[s.paywallButton, { backgroundColor: colors.primary }]}
              activeOpacity={0.8}
              disabled={paywallUpgrading}
              onPress={async () => {
                setPaywallUpgrading(true);
                try {
                  await upgradeTier("monthly");
                  if (pendingEntry) {
                    await addTimeEntry(pendingEntry);
                    setPendingEntry(null);
                  }
                  setShowPaywall(false);
                } catch {}
                setPaywallUpgrading(false);
              }}
            >
              {paywallUpgrading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.paywallButtonText}>Upgrade Monthly — $19.99/mo</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.paywallButton, { backgroundColor: colors.primary, opacity: 0.9 }]}
              activeOpacity={0.8}
              disabled={paywallUpgrading}
              onPress={async () => {
                setPaywallUpgrading(true);
                try {
                  await upgradeTier("yearly");
                  if (pendingEntry) {
                    await addTimeEntry(pendingEntry);
                    setPendingEntry(null);
                  }
                  setShowPaywall(false);
                } catch {}
                setPaywallUpgrading(false);
              }}
            >
              {paywallUpgrading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.paywallButtonText}>Upgrade Yearly — $199/yr (Save $40)</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.paywallButton, { backgroundColor: colors.surfaceSecondary }]}
              onPress={() => { setShowPaywall(false); setPendingEntry(null); }}
              activeOpacity={0.8}
            >
              <Text style={[s.paywallButtonText, { color: colors.text }]}>Not Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={isNewSignup} animationType="fade" transparent>
        <View style={s.paywallOverlay}>
          <View style={[s.paywallBox, { maxWidth: 400, paddingBottom: 20 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
              <Feather name="check-circle" size={32} color={colors.primary} />
            </View>
            <Text style={s.paywallTitle}>Welcome to Time Tracker!</Text>
            <Text style={[s.paywallMessage, { marginBottom: 16 }]}>
              Your account is ready. Choose a plan to get started:
            </Text>

            {welcomeSuccess ? (
              <View style={{ alignItems: "center", gap: 12, width: "100%" }}>
                <Feather name="check-circle" size={40} color="#16a34a" />
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#16a34a", textAlign: "center" }}>{welcomeSuccess}</Text>
                <TouchableOpacity
                  style={[s.paywallButton, { backgroundColor: colors.primary, width: "100%" }]}
                  onPress={() => { clearNewSignup(); setWelcomeSuccess(""); }}
                  activeOpacity={0.8}
                >
                  <Text style={s.paywallButtonText}>Get Started</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={{ width: "100%", maxHeight: 340 }} showsVerticalScrollIndicator={false}>
                <TouchableOpacity
                  style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 10 }}
                  activeOpacity={0.8}
                  onPress={() => { clearNewSignup(); }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text }}>Free</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.textSecondary }}>$0</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textSecondary, marginTop: 4 }}>10 entries per month</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.primary, padding: 16, marginBottom: 10 }}
                  activeOpacity={0.7}
                  disabled={welcomeUpgrading}
                  onPress={async () => {
                    setWelcomeUpgrading(true);
                    try {
                      await upgradeTier("monthly");
                      setWelcomeSuccess("Upgraded to Monthly Pro!");
                    } catch {}
                    setWelcomeUpgrading(false);
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text }}>Monthly</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.primary }}>$19.99<Text style={{ fontSize: 13, color: colors.textSecondary }}>/mo</Text></Text>
                  </View>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textSecondary, marginTop: 4 }}>Unlimited entries</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 2, borderColor: colors.primary, padding: 16, marginBottom: 10 }}
                  activeOpacity={0.7}
                  disabled={welcomeUpgrading}
                  onPress={async () => {
                    setWelcomeUpgrading(true);
                    try {
                      await upgradeTier("yearly");
                      setWelcomeSuccess("Upgraded to Yearly Pro!");
                    } catch {}
                    setWelcomeUpgrading(false);
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text }}>Yearly</Text>
                    <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.primary }}>$199<Text style={{ fontSize: 13, color: colors.textSecondary }}>/yr</Text></Text>
                  </View>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textSecondary, marginTop: 4 }}>Unlimited entries · 2 months free</Text>
                  <View style={{ backgroundColor: "#dcfce7", borderRadius: 8, paddingVertical: 4, paddingHorizontal: 10, alignSelf: "flex-start", marginTop: 8 }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#16a34a" }}>Best Value</Text>
                  </View>
                </TouchableOpacity>

                {welcomeUpgrading && <ActivityIndicator style={{ marginTop: 4 }} color={colors.primary} />}
              </ScrollView>
            )}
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
    paywallOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    paywallBox: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 28,
      width: "100%",
      maxWidth: 360,
      alignItems: "center",
      gap: 12,
    },
    paywallIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primaryLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 4,
    },
    paywallTitle: {
      fontSize: 20,
      fontFamily: "Inter_700Bold",
      color: colors.text,
      textAlign: "center",
    },
    paywallMessage: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
      marginBottom: 8,
    },
    paywallButton: {
      width: "100%",
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    paywallButtonText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
