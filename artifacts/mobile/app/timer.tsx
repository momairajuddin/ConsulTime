import React, { useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useTimer } from "@/contexts/TimerContext";

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { timerState, stopTimer, resetTimer, addTimeEntry } = useTimer();

  const formatElapsed = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const handleStop = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const result = stopTimer();
    if (result && timerState.selectedClient) {
      const durationMinutes = Math.round(result.elapsedSeconds / 60);
      const rate = timerState.selectedClient.hourly_rate;
      const totalAmount = (durationMinutes / 60) * rate;

      addTimeEntry({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        client_id: timerState.selectedClient.id,
        service_id: null,
        start_time: result.startTime.toISOString(),
        end_time: result.endTime.toISOString(),
        duration_minutes: durationMinutes,
        billable_minutes: durationMinutes,
        total_amount: parseFloat(totalAmount.toFixed(2)),
        notes: null,
        travel_time_minutes: 0,
        expenses: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      Alert.alert(
        "Time Logged",
        `${durationMinutes} minutes logged for ${timerState.selectedClient.name}.\nAmount: $${totalAmount.toFixed(2)}`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } else {
      router.back();
    }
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

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopPadding }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={24} color={Colors.light.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Timer</Text>
        <View style={{ width: 24 }} />
      </View>

      {timerState.selectedClient && (
        <View style={styles.clientBadge}>
          <Feather name="user" size={16} color={Colors.light.primary} />
          <Text style={styles.clientBadgeText}>{timerState.selectedClient.name}</Text>
        </View>
      )}

      <View style={styles.timerSection}>
        <View style={styles.timerRing}>
          <Text style={styles.timerText}>{formatElapsed(timerState.elapsedSeconds)}</Text>
          <View style={styles.statusDot} />
        </View>
        {timerState.startTime && (
          <Text style={styles.startedAt}>
            Started at {timerState.startTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
          </Text>
        )}
      </View>

      <View style={[styles.buttonsSection, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}>
        <TouchableOpacity style={styles.stopButton} onPress={handleStop} activeOpacity={0.8} testID="stop-timer-btn">
          <Feather name="square" size={22} color="#fff" />
          <Text style={styles.stopButtonText}>Stop & Save</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelTimerButton} onPress={handleCancel} activeOpacity={0.8} testID="cancel-timer-btn">
          <Feather name="x" size={22} color={Colors.light.error} />
          <Text style={styles.cancelTimerText}>Cancel</Text>
        </TouchableOpacity>
      </View>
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
    gap: 16,
  },
  timerRing: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 4,
    borderColor: Colors.light.primary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.surface,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
  },
  timerText: {
    fontSize: 48,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    letterSpacing: -1,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.light.success,
    marginTop: 12,
  },
  startedAt: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  buttonsSection: {
    paddingHorizontal: 20,
    gap: 12,
  },
  stopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    paddingVertical: 20,
    gap: 10,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  stopButtonText: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  cancelTimerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.errorLight,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 10,
  },
  cancelTimerText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.error,
  },
});
