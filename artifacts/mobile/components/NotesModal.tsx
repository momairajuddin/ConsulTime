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
  KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { formatDuration, calculateTotalAmount } from "@/lib/billing";
import type { Client } from "@/lib/types";

export interface NotesSubmitData {
  notes: string;
  expenses: number;
  travelTimeMinutes: number;
  selectedClient: Client;
}

interface NotesModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: NotesSubmitData) => void;
  predefinedNotes: string[];
  roundedStart: Date;
  roundedEnd: Date;
  actualMinutes: number;
  billableMinutes: number;
  hourlyRate: number;
  client: Client;
  clients: Client[];
  allowClientSwitch?: boolean;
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
  hourlyRate,
  client: initialClient,
  clients,
  allowClientSwitch = false,
}: NotesModalProps) {
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState("");
  const [selectedPredefined, setSelectedPredefined] = useState<string[]>([]);
  const [expensesText, setExpensesText] = useState("");
  const [travelTimeText, setTravelTimeText] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client>(initialClient);
  const [showClientPicker, setShowClientPicker] = useState(false);

  const currentRate = selectedClient.hourly_rate;
  const totalAmount = calculateTotalAmount(billableMinutes, currentRate);
  const expenses = parseFloat(expensesText) || 0;
  const travelMinutes = parseInt(travelTimeText, 10) || 0;
  const grandTotal = totalAmount + expenses;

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

    if (expensesText.trim() && isNaN(parseFloat(expensesText))) {
      Alert.alert("Invalid Expenses", "Please enter a valid number for expenses.");
      return;
    }

    if (travelTimeText.trim() && isNaN(parseInt(travelTimeText, 10))) {
      Alert.alert("Invalid Travel Time", "Please enter a valid number of minutes.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit({
      notes: allNotes.join("; "),
      expenses,
      travelTimeMinutes: travelMinutes,
      selectedClient,
    });
    resetForm();
  };

  const resetForm = () => {
    setNotes("");
    setSelectedPredefined([]);
    setExpensesText("");
    setTravelTimeText("");
  };

  const handleCancel = () => {
    Alert.alert("Discard Entry?", "If you go back, this time entry will not be saved.", [
      { text: "Stay", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          resetForm();
          onClose();
        },
      },
    ]);
  };

  const formatTimeStr = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={Colors.light.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Session Details</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner} keyboardShouldPersistTaps="handled">
            <View style={styles.summaryCard}>
              <View style={styles.clientRow}>
                <Text style={styles.summaryClient}>{selectedClient.name}</Text>
                {allowClientSwitch ? (
                  <TouchableOpacity
                    style={styles.switchClientBtn}
                    onPress={() => setShowClientPicker(true)}
                    activeOpacity={0.7}
                  >
                    <Feather name="repeat" size={14} color={Colors.light.primary} />
                    <Text style={styles.switchClientText}>Switch</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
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
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Rate</Text>
                <Text style={styles.summaryValue}>${currentRate.toFixed(2)}/hr</Text>
              </View>
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Session Total</Text>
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
              numberOfLines={3}
              textAlignVertical="top"
            />

            <Text style={styles.sectionLabel}>Extras</Text>
            <View style={styles.extrasCard}>
              <View style={styles.extraRow}>
                <View style={styles.extraLabelRow}>
                  <Feather name="dollar-sign" size={16} color={Colors.light.primary} />
                  <Text style={styles.extraLabel}>Expenses</Text>
                </View>
                <TextInput
                  style={styles.extraInput}
                  value={expensesText}
                  onChangeText={(t) => setExpensesText(t.replace(/[^0-9.]/g, ""))}
                  placeholder="0.00"
                  placeholderTextColor={Colors.light.textTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.extraDivider} />
              <View style={styles.extraRow}>
                <View style={styles.extraLabelRow}>
                  <Feather name="navigation" size={16} color={Colors.light.primary} />
                  <Text style={styles.extraLabel}>Travel Time</Text>
                </View>
                <View style={styles.extraInputRow}>
                  <TextInput
                    style={styles.extraInput}
                    value={travelTimeText}
                    onChangeText={(t) => setTravelTimeText(t.replace(/[^0-9]/g, ""))}
                    placeholder="0"
                    placeholderTextColor={Colors.light.textTertiary}
                    keyboardType="number-pad"
                  />
                  <Text style={styles.extraUnit}>min</Text>
                </View>
              </View>
            </View>

            {expenses > 0 ? (
              <View style={styles.grandTotalCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Session</Text>
                  <Text style={styles.summaryValue}>${totalAmount.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Expenses</Text>
                  <Text style={styles.summaryValue}>${expenses.toFixed(2)}</Text>
                </View>
                <View style={[styles.summaryRow, styles.totalRow]}>
                  <Text style={styles.totalLabel}>Grand Total</Text>
                  <Text style={styles.totalValue}>${grandTotal.toFixed(2)}</Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 16) }]}>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSubmit}
              activeOpacity={0.8}
              testID="save-notes-btn"
            >
              <Feather name="check" size={20} color="#fff" />
              <Text style={styles.saveButtonText}>Save Entry — ${grandTotal.toFixed(2)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={showClientPicker} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setShowClientPicker(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={Colors.light.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Switch Client</Text>
            <View style={{ width: 24 }} />
          </View>
          <ScrollView style={styles.scrollContent} contentContainerStyle={styles.clientListContent}>
            {clients.map((c) => {
              const isActive = c.id === selectedClient.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.clientPickerItem, isActive && styles.clientPickerItemActive]}
                  onPress={() => {
                    setSelectedClient(c);
                    setShowClientPicker(false);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.clientAvatar, isActive && styles.clientAvatarActive]}>
                    <Text style={[styles.clientAvatarText, isActive && styles.clientAvatarTextActive]}>
                      {c.name.charAt(0)}
                    </Text>
                  </View>
                  <View style={styles.clientPickerInfo}>
                    <Text style={[styles.clientPickerName, isActive && styles.clientPickerNameActive]}>
                      {c.name}
                    </Text>
                    <Text style={styles.clientPickerRate}>${c.hourly_rate.toFixed(2)}/hr</Text>
                  </View>
                  {isActive ? (
                    <Feather name="check-circle" size={20} color={Colors.light.primary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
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
    gap: 16,
    paddingBottom: 40,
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
  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  summaryClient: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  switchClientBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  switchClientText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primary,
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
    minHeight: 80,
  },
  extrasCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    overflow: "hidden",
  },
  extraRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  extraLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  extraLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  extraInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  extraInput: {
    backgroundColor: Colors.light.surfaceSecondary,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
    textAlign: "right",
    minWidth: 80,
  },
  extraUnit: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  extraDivider: {
    height: 1,
    backgroundColor: Colors.light.borderLight,
    marginHorizontal: 16,
  },
  grandTotalCard: {
    backgroundColor: Colors.light.successLight,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.light.success + "30",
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
  clientListContent: {
    padding: 16,
    gap: 8,
  },
  clientPickerItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  clientPickerItemActive: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.primaryLight,
  },
  clientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  clientAvatarActive: {
    backgroundColor: Colors.light.primary,
  },
  clientAvatarText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
  },
  clientAvatarTextActive: {
    color: "#fff",
  },
  clientPickerInfo: {
    flex: 1,
  },
  clientPickerName: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  clientPickerNameActive: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primaryDark,
  },
  clientPickerRate: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
});
