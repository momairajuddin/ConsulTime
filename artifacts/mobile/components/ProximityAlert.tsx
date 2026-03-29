import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useLocation } from "@/contexts/LocationContext";
import { useTimer } from "@/contexts/TimerContext";
import { useRouter } from "expo-router";

export default function ProximityAlert() {
  const { nearbyClient, dismissNearbyClient } = useLocation();
  const { selectClient, startTimer, timerState } = useTimer();
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (nearbyClient && !timerState.isRunning) {
      setVisible(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      setVisible(false);
    }
  }, [nearbyClient, timerState.isRunning]);

  const handleStartTimer = () => {
    if (!nearbyClient) return;
    selectClient(nearbyClient);
    startTimer();
    setVisible(false);
    dismissNearbyClient();
    router.push("/timer");
  };

  const handleDismiss = () => {
    setVisible(false);
    dismissNearbyClient();
  };

  if (!nearbyClient) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Feather name="map-pin" size={32} color={Colors.light.primary} />
          </View>

          <Text style={styles.title}>Client Nearby</Text>
          <Text style={styles.message}>
            You are near{" "}
            <Text style={styles.clientName}>{nearbyClient.name}</Text>.
            {"\n"}Start timer?
          </Text>

          {nearbyClient.address ? (
            <View style={styles.addressRow}>
              <Feather name="navigation" size={14} color={Colors.light.textTertiary} />
              <Text style={styles.addressText}>{nearbyClient.address}</Text>
            </View>
          ) : null}

          <View style={styles.rateRow}>
            <Feather name="dollar-sign" size={14} color={Colors.light.primary} />
            <Text style={styles.rateText}>${nearbyClient.hourly_rate.toFixed(2)}/hr</Text>
          </View>

          <View style={styles.buttonsRow}>
            <TouchableOpacity style={styles.dismissBtn} onPress={handleDismiss} activeOpacity={0.8}>
              <Text style={styles.dismissText}>Not Now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.startBtn} onPress={handleStartTimer} activeOpacity={0.8}>
              <Feather name="play" size={18} color="#fff" />
              <Text style={styles.startText}>Start Timer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.light.overlay,
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  card: {
    backgroundColor: Colors.light.surface,
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.light.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  message: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },
  clientName: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addressText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rateText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primaryDark,
  },
  buttonsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    width: "100%",
  },
  dismissBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Colors.light.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  dismissText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  startBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Colors.light.primary,
    gap: 6,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  startText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
