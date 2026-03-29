import React, { useEffect, useState, useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import { useLocation } from "@/contexts/LocationContext";
import { useTimer } from "@/contexts/TimerContext";
import { useRouter } from "expo-router";

export default function ProximityAlert() {
  const { nearbyClient, dismissNearbyClient } = useLocation();
  const { selectClient, startTimer, timerState } = useTimer();
  const router = useRouter();
  const { colors } = useTheme();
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

  const s = useMemo(() => createStyles(colors), [colors]);

  if (!nearbyClient) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.iconContainer}>
            <Feather name="map-pin" size={32} color={colors.primary} />
          </View>

          <Text style={s.title}>Client Nearby</Text>
          <Text style={s.message}>
            You are near{" "}
            <Text style={s.clientName}>{nearbyClient.name}</Text>.
            {"\n"}Start timer?
          </Text>

          {nearbyClient.address ? (
            <View style={s.addressRow}>
              <Feather name="navigation" size={14} color={colors.textTertiary} />
              <Text style={s.addressText}>{nearbyClient.address}</Text>
            </View>
          ) : null}

          <View style={s.rateRow}>
            <Feather name="dollar-sign" size={14} color={colors.primary} />
            <Text style={s.rateText}>${nearbyClient.hourly_rate.toFixed(2)}/hr</Text>
          </View>

          <View style={s.buttonsRow}>
            <TouchableOpacity style={s.dismissBtn} onPress={handleDismiss} activeOpacity={0.8}>
              <Text style={s.dismissText}>Not Now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.startBtn} onPress={handleStartTimer} activeOpacity={0.8}>
              <Feather name="play" size={18} color="#fff" />
              <Text style={s.startText}>Start Timer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "center", paddingHorizontal: 30 },
    card: { backgroundColor: colors.surface, borderRadius: 24, padding: 28, alignItems: "center", gap: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 8 },
    iconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.text },
    message: { fontSize: 16, fontFamily: "Inter_400Regular", color: colors.textSecondary, textAlign: "center", lineHeight: 24 },
    clientName: { fontFamily: "Inter_600SemiBold", color: colors.text },
    addressRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    addressText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textTertiary },
    rateRow: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.primaryLight, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
    rateText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.primaryDark },
    buttonsRow: { flexDirection: "row", gap: 10, marginTop: 8, width: "100%" },
    dismissBtn: { flex: 1, alignItems: "center", paddingVertical: 16, borderRadius: 14, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
    dismissText: { fontSize: 16, fontFamily: "Inter_500Medium", color: colors.textSecondary },
    startBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16, borderRadius: 14, backgroundColor: colors.primary, gap: 6, shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 },
    startText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
  });
