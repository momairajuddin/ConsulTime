import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

interface ManualTimeModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (startTime: Date, endTime: Date) => void;
}

export default function ManualTimeModal({ visible, onClose, onSubmit }: ManualTimeModalProps) {
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [startHour, setStartHour] = useState(String(now.getHours()).padStart(2, "0"));
  const [startMinute, setStartMinute] = useState("00");
  const [endHour, setEndHour] = useState(String(now.getHours()).padStart(2, "0"));
  const [endMinute, setEndMinute] = useState(String(now.getMinutes()).padStart(2, "0"));

  const handleSubmit = () => {
    const sH = parseInt(startHour, 10);
    const sM = parseInt(startMinute, 10);
    const eH = parseInt(endHour, 10);
    const eM = parseInt(endMinute, 10);

    if (isNaN(sH) || isNaN(sM) || isNaN(eH) || isNaN(eM)) {
      Alert.alert("Invalid Time", "Please enter valid hours and minutes.");
      return;
    }
    if (sH < 0 || sH > 23 || eH < 0 || eH > 23 || sM < 0 || sM > 59 || eM < 0 || eM > 59) {
      Alert.alert("Invalid Time", "Hours must be 0-23 and minutes must be 0-59.");
      return;
    }

    const start = new Date();
    start.setHours(sH, sM, 0, 0);
    const end = new Date();
    end.setHours(eH, eM, 0, 0);

    if (end <= start) {
      Alert.alert("Invalid Range", "End time must be after start time.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit(start, end);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Specify Time</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Feather name="x" size={24} color={Colors.light.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.timeSection}>
            <Text style={styles.label}>Start Time</Text>
            <View style={styles.timeInputRow}>
              <View style={styles.timeInputWrapper}>
                <TextInput
                  style={styles.timeInput}
                  value={startHour}
                  onChangeText={(t) => setStartHour(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="HH"
                  placeholderTextColor={Colors.light.textTertiary}
                  testID="start-hour"
                />
                <Text style={styles.timeLabel}>hr</Text>
              </View>
              <Text style={styles.timeSeparator}>:</Text>
              <View style={styles.timeInputWrapper}>
                <TextInput
                  style={styles.timeInput}
                  value={startMinute}
                  onChangeText={(t) => setStartMinute(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="MM"
                  placeholderTextColor={Colors.light.textTertiary}
                  testID="start-minute"
                />
                <Text style={styles.timeLabel}>min</Text>
              </View>
            </View>
          </View>

          <View style={styles.timeSection}>
            <Text style={styles.label}>End Time</Text>
            <View style={styles.timeInputRow}>
              <View style={styles.timeInputWrapper}>
                <TextInput
                  style={styles.timeInput}
                  value={endHour}
                  onChangeText={(t) => setEndHour(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="HH"
                  placeholderTextColor={Colors.light.textTertiary}
                  testID="end-hour"
                />
                <Text style={styles.timeLabel}>hr</Text>
              </View>
              <Text style={styles.timeSeparator}>:</Text>
              <View style={styles.timeInputWrapper}>
                <TextInput
                  style={styles.timeInput}
                  value={endMinute}
                  onChangeText={(t) => setEndMinute(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="MM"
                  placeholderTextColor={Colors.light.textTertiary}
                  testID="end-minute"
                />
                <Text style={styles.timeLabel}>min</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit} activeOpacity={0.8} testID="submit-time">
            <Feather name="check" size={20} color="#fff" />
            <Text style={styles.submitText}>Confirm Time</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  content: {
    padding: 24,
    gap: 28,
  },
  timeSection: {
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  timeInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeInputWrapper: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  timeInput: {
    width: "100%",
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.light.border,
    fontSize: 32,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    textAlign: "center",
    paddingVertical: 16,
  },
  timeLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  timeSeparator: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    color: Colors.light.textSecondary,
    marginBottom: 18,
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 8,
    marginTop: 8,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
