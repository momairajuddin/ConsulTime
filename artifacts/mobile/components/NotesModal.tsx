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
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { formatDuration } from "@/lib/billing";

interface NotesModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
  predefinedNotes: string[];
  roundedStart: Date;
  roundedEnd: Date;
  actualMinutes: number;
  billableMinutes: number;
  totalAmount: number;
  clientName: string;
}

export default function NotesModal({
  visible,
  onClose,
  onSubmit,
  predefinedNotes,
  roundedStart,
  roundedEnd,
  actualMinutes,
  billableMinutes,
  totalAmount,
  clientName,
}: NotesModalProps) {
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState("");
  const [selectedPredefined, setSelectedPredefined] = useState<string[]>([]);

  const togglePredefined = (note: string) => {
    setSelectedPredefined((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const handleSubmit = () => {
    const allNotes = [...selectedPredefined];
    if (notes.trim()) allNotes.push(notes.trim());

    if (allNotes.length === 0) {
      Alert.alert("Notes Required", "Please select or enter at least one note before saving.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit(allNotes.join("; "));
    setNotes("");
    setSelectedPredefined([]);
  };

  const handleCancel = () => {
    Alert.alert("Discard Entry?", "If you go back, this time entry will not be saved.", [
      { text: "Stay", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setNotes("");
          setSelectedPredefined([]);
          onClose();
        },
      },
    ]);
  };

  const formatTimeStr = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Feather name="arrow-left" size={24} color={Colors.light.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Session Notes</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryClient}>{clientName}</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Time</Text>
              <Text style={styles.summaryValue}>
                {formatTimeStr(roundedStart)} - {formatTimeStr(roundedEnd)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Actual</Text>
              <Text style={styles.summaryValue}>{formatDuration(actualMinutes)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Billable</Text>
              <Text style={[styles.summaryValue, styles.billableValue]}>{formatDuration(billableMinutes)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>${totalAmount.toFixed(2)}</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Quick Notes</Text>
          <View style={styles.chipsContainer}>
            {predefinedNotes.map((note) => {
              const isSelected = selectedPredefined.includes(note);
              return (
                <TouchableOpacity
                  key={note}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => togglePredefined(note)}
                  activeOpacity={0.7}
                >
                  {isSelected ? (
                    <Feather name="check" size={14} color="#fff" />
                  ) : null}
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {note}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Additional Notes</Text>
          <TextInput
            style={styles.textArea}
            value={notes}
            onChangeText={setNotes}
            placeholder="Add any extra details..."
            placeholderTextColor={Colors.light.textTertiary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 16) }]}>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSubmit}
            activeOpacity={0.8}
            testID="save-notes-btn"
          >
            <Feather name="check" size={20} color="#fff" />
            <Text style={styles.saveButtonText}>Save Entry</Text>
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
  headerTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 20,
    gap: 20,
  },
  summaryCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  summaryClient: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  billableValue: {
    color: Colors.light.primary,
    fontFamily: "Inter_600SemiBold",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.light.borderLight,
    paddingTop: 10,
    marginTop: 4,
  },
  totalLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  totalValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.light.success,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  chipSelected: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  chipText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  chipTextSelected: {
    color: "#fff",
  },
  textArea: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    minHeight: 100,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.borderLight,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    paddingVertical: 18,
    gap: 8,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
