import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/contexts/ThemeContext";
import { useServices } from "@/contexts/ServicesContext";
import { formatDuration, calculateTotalAmount } from "@/lib/billing";
import type { Client, Service } from "@/lib/types";

export interface NotesSubmitData {
  notes: string;
  expenses: number;
  travelTimeMinutes: number;
  selectedClient: Client;
  selectedService: Service | null;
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
  const { colors } = useTheme();
  const { services } = useServices();
  const [notes, setNotes] = useState("");
  const [selectedPredefined, setSelectedPredefined] = useState<string[]>([]);
  const [expensesText, setExpensesText] = useState("");
  const [travelTimeText, setTravelTimeText] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client>(initialClient);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServicePicker, setShowServicePicker] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showNotesWarning, setShowNotesWarning] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const currentRate = selectedClient.hourly_rate;
  const totalAmount = calculateTotalAmount(billableMinutes, currentRate);
  const expenses = parseFloat(expensesText) || 0;
  const travelMinutes = parseInt(travelTimeText, 10) || 0;
  const grandTotal = totalAmount + expenses;

  const s = useMemo(() => createStyles(colors), [colors]);

  const togglePredefined = (note: string) => {
    setSelectedPredefined((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const handleSubmit = () => {
    const allNotes = [...selectedPredefined];
    if (notes.trim()) allNotes.push(notes.trim());

    const hasService = selectedService !== null;
    const hasQuickNotes = selectedPredefined.length > 0;
    const hasAdditionalNotes = notes.trim().length > 0;

    if (!hasService && !hasQuickNotes && !hasAdditionalNotes) {
      setShowNotesWarning(true);
      return;
    }

    if (expensesText.trim() && isNaN(parseFloat(expensesText))) {
      return;
    }

    if (travelTimeText.trim() && isNaN(parseInt(travelTimeText, 10))) {
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit({
      notes: allNotes.join("; "),
      expenses,
      travelTimeMinutes: travelMinutes,
      selectedClient,
      selectedService,
    });
    resetForm();
  };

  const resetForm = () => {
    setNotes("");
    setSelectedPredefined([]);
    setExpensesText("");
    setTravelTimeText("");
    setSelectedService(null);
  };

  const handleCancel = () => {
    setShowDiscardConfirm(true);
  };

  const confirmDiscard = () => {
    setShowDiscardConfirm(false);
    resetForm();
    onClose();
  };

  const formatTimeStr = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[s.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={s.header}>
            <TouchableOpacity onPress={handleCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Session Details</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={s.scrollContent} contentContainerStyle={s.scrollInner} keyboardShouldPersistTaps="handled">
            <View style={s.summaryCard}>
              <View style={s.clientRow}>
                <Text style={s.summaryClient}>{selectedClient.name}</Text>
                {allowClientSwitch ? (
                  <TouchableOpacity
                    style={s.switchClientBtn}
                    onPress={() => setShowClientPicker(true)}
                    activeOpacity={0.7}
                  >
                    <Feather name="repeat" size={14} color={colors.primary} />
                    <Text style={s.switchClientText}>Switch</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Time</Text>
                <Text style={s.summaryValue}>
                  {formatTimeStr(roundedStart)} - {formatTimeStr(roundedEnd)}
                </Text>
              </View>
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Actual</Text>
                <Text style={s.summaryValue}>{formatDuration(actualMinutes)}</Text>
              </View>
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Billable</Text>
                <Text style={[s.summaryValue, s.billableValue]}>{formatDuration(billableMinutes)}</Text>
              </View>
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Rate</Text>
                <Text style={s.summaryValue}>${currentRate.toFixed(2)}/hr</Text>
              </View>
              <View style={[s.summaryRow, s.totalRow]}>
                <Text style={s.totalLabel}>Session Total</Text>
                <Text style={s.totalValue}>${totalAmount.toFixed(2)}</Text>
              </View>
            </View>

            <Text style={s.sectionLabel}>Onsite Services</Text>
            <TouchableOpacity
              style={s.serviceSelector}
              onPress={() => setShowServicePicker(!showServicePicker)}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                <Feather name="briefcase" size={18} color={selectedService ? colors.primary : colors.textTertiary} />
                <Text style={[s.serviceSelectorText, !selectedService && { color: colors.textTertiary }]}>
                  {selectedService ? selectedService.name : "Select a service..."}
                </Text>
              </View>
              <Feather name={showServicePicker ? "chevron-up" : "chevron-down"} size={18} color={colors.textTertiary} />
            </TouchableOpacity>
            {showServicePicker && (
              <View style={s.serviceDropdown}>
                {services.length === 0 ? (
                  <Text style={s.serviceEmptyText}>No services configured. Add them in Settings.</Text>
                ) : (
                  services.map((svc) => {
                    const isActive = selectedService?.id === svc.id;
                    return (
                      <TouchableOpacity
                        key={svc.id}
                        style={[s.serviceOption, isActive && s.serviceOptionActive]}
                        onPress={() => {
                          setSelectedService(isActive ? null : svc);
                          setShowServicePicker(false);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={[s.serviceOptionText, isActive && s.serviceOptionTextActive]}>
                          {svc.name}
                        </Text>
                        {isActive ? <Feather name="check" size={16} color={colors.primary} /> : null}
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}

            <Text style={s.sectionLabel}>Quick Notes</Text>
            <View style={s.chipsContainer}>
              {predefinedNotes.map((note) => {
                const isSelected = selectedPredefined.includes(note);
                return (
                  <TouchableOpacity
                    key={note}
                    style={[s.chip, isSelected && s.chipSelected]}
                    onPress={() => togglePredefined(note)}
                    activeOpacity={0.7}
                  >
                    {isSelected ? (
                      <Feather name="check" size={14} color="#fff" />
                    ) : null}
                    <Text style={[s.chipText, isSelected && s.chipTextSelected]}>
                      {note}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={s.sectionLabel}>Additional Notes</Text>
            <TextInput
              style={s.textArea}
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any extra details..."
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <Text style={s.sectionLabel}>Extras</Text>
            <View style={s.extrasCard}>
              <View style={s.extraRow}>
                <View style={s.extraLabelRow}>
                  <Feather name="dollar-sign" size={16} color={colors.primary} />
                  <Text style={s.extraLabel}>Expenses</Text>
                </View>
                <TextInput
                  style={s.extraInput}
                  value={expensesText}
                  onChangeText={(t) => setExpensesText(t.replace(/[^0-9.]/g, ""))}
                  placeholder="0.00"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={s.extraDivider} />
              <View style={s.extraRow}>
                <View style={s.extraLabelRow}>
                  <Feather name="navigation" size={16} color={colors.primary} />
                  <Text style={s.extraLabel}>Travel Time</Text>
                </View>
                <View style={s.extraInputRow}>
                  <TextInput
                    style={s.extraInput}
                    value={travelTimeText}
                    onChangeText={(t) => setTravelTimeText(t.replace(/[^0-9]/g, ""))}
                    placeholder="0"
                    placeholderTextColor={colors.textTertiary}
                    keyboardType="number-pad"
                  />
                  <Text style={s.extraUnit}>min</Text>
                </View>
              </View>
            </View>

            {expenses > 0 ? (
              <View style={s.grandTotalCard}>
                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Session</Text>
                  <Text style={s.summaryValue}>${totalAmount.toFixed(2)}</Text>
                </View>
                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Expenses</Text>
                  <Text style={s.summaryValue}>${expenses.toFixed(2)}</Text>
                </View>
                <View style={[s.summaryRow, s.totalRow]}>
                  <Text style={s.totalLabel}>Grand Total</Text>
                  <Text style={s.totalValue}>${grandTotal.toFixed(2)}</Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[s.footer, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 16) }]}>
            <TouchableOpacity
              style={s.saveButton}
              onPress={handleSubmit}
              activeOpacity={0.8}
              testID="save-notes-btn"
            >
              <Feather name="check" size={20} color="#fff" />
              <Text style={s.saveButtonText}>Save Entry — ${grandTotal.toFixed(2)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={showClientPicker} animationType="slide" presentationStyle="pageSheet">
        <View style={[s.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={s.header}>
            <TouchableOpacity onPress={() => setShowClientPicker(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Feather name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Switch Client</Text>
            <View style={{ width: 24 }} />
          </View>
          <ScrollView style={s.scrollContent} contentContainerStyle={s.clientListContent}>
            {clients.map((c) => {
              const isActive = c.id === selectedClient.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[s.clientPickerItem, isActive && s.clientPickerItemActive]}
                  onPress={() => {
                    setSelectedClient(c);
                    setShowClientPicker(false);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[s.clientAvatar, isActive && s.clientAvatarActive]}>
                    <Text style={[s.clientAvatarText, isActive && s.clientAvatarTextActive]}>
                      {c.name.charAt(0)}
                    </Text>
                  </View>
                  <View style={s.clientPickerInfo}>
                    <Text style={[s.clientPickerName, isActive && s.clientPickerNameActive]}>
                      {c.name}
                    </Text>
                    <Text style={s.clientPickerRate}>${c.hourly_rate.toFixed(2)}/hr</Text>
                  </View>
                  {isActive ? (
                    <Feather name="check-circle" size={20} color={colors.primary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={showNotesWarning} animationType="fade" transparent>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Feather name="alert-circle" size={32} color={colors.warning} style={{ alignSelf: "center", marginBottom: 8 }} />
            <Text style={s.alertTitle}>Details Required</Text>
            <Text style={s.alertMessage}>Please select an onsite service, a quick note, or enter additional notes before saving.</Text>
            <TouchableOpacity style={s.alertButton} onPress={() => setShowNotesWarning(false)} activeOpacity={0.8}>
              <Text style={s.alertButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showDiscardConfirm} animationType="fade" transparent>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Discard Entry?</Text>
            <Text style={s.alertMessage}>If you go back, this time entry will not be saved.</Text>
            <View style={s.alertButtons}>
              <TouchableOpacity style={s.alertCancelBtn} onPress={() => setShowDiscardConfirm(false)} activeOpacity={0.8}>
                <Text style={s.alertCancelText}>Stay</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.alertDestructiveBtn} onPress={confirmDiscard} activeOpacity={0.8}>
                <Text style={s.alertDestructiveText}>Discard</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    headerTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.text },
    scrollContent: { flex: 1 },
    scrollInner: { padding: 20, gap: 16, paddingBottom: 40 },
    summaryCard: { backgroundColor: colors.surface, borderRadius: 4, padding: 18, gap: 10, borderWidth: 1, borderColor: colors.borderLight, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
    clientRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
    summaryClient: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.text },
    switchClientBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.primaryLight, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 6 },
    switchClientText: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.primary },
    summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    summaryLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.textSecondary },
    summaryValue: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.text },
    billableValue: { color: colors.primary, fontFamily: "Inter_600SemiBold" },
    totalRow: { borderTopWidth: 1, borderTopColor: colors.borderLight, paddingTop: 10, marginTop: 4 },
    totalLabel: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text },
    totalValue: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.success },
    sectionLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5 },
    serviceSelector: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: 4, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingVertical: 14 },
    serviceSelectorText: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.text },
    serviceDropdown: { backgroundColor: colors.surface, borderRadius: 4, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    serviceOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    serviceOptionActive: { backgroundColor: colors.primaryLight },
    serviceOptionText: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.text },
    serviceOptionTextActive: { fontFamily: "Inter_600SemiBold", color: colors.primaryDark },
    serviceEmptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.textTertiary, padding: 16, textAlign: "center" },
    chipsContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceSecondary, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 10, gap: 6, borderWidth: 1, borderColor: colors.border },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.text },
    chipTextSelected: { color: "#fff" },
    textArea: { backgroundColor: colors.surface, borderRadius: 4, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.text, minHeight: 80 },
    extrasCard: { backgroundColor: colors.surface, borderRadius: 4, borderWidth: 1, borderColor: colors.borderLight, overflow: "hidden" },
    extraRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 },
    extraLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    extraLabel: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.text },
    extraInputRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    extraInput: { backgroundColor: colors.surfaceSecondary, borderRadius: 4, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, fontFamily: "Inter_500Medium", color: colors.text, textAlign: "right", minWidth: 80 },
    extraUnit: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textTertiary },
    extraDivider: { height: 1, backgroundColor: colors.borderLight, marginHorizontal: 16 },
    grandTotalCard: { backgroundColor: colors.successLight, borderRadius: 4, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.success + "30" },
    footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.borderLight },
    saveButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderRadius: 4, paddingVertical: 18, gap: 8, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    saveButtonText: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: "#fff" },
    clientListContent: { padding: 16, gap: 8 },
    clientPickerItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 4, padding: 14, gap: 12, borderWidth: 1, borderColor: colors.borderLight },
    clientPickerItemActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
    clientAvatar: { width: 40, height: 40, borderRadius: 4, backgroundColor: colors.surfaceSecondary, alignItems: "center", justifyContent: "center" },
    clientAvatarActive: { backgroundColor: colors.primary },
    clientAvatarText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.textSecondary },
    clientAvatarTextActive: { color: "#fff" },
    clientPickerInfo: { flex: 1 },
    clientPickerName: { fontSize: 16, fontFamily: "Inter_500Medium", color: colors.text },
    clientPickerNameActive: { fontFamily: "Inter_600SemiBold", color: colors.primaryDark },
    clientPickerRate: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textSecondary, marginTop: 2 },
    alertOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 32 },
    alertBox: { backgroundColor: colors.surface, borderRadius: 6, padding: 24, width: "100%", maxWidth: 340, borderWidth: 1, borderColor: colors.borderLight },
    alertTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.text, textAlign: "center", marginBottom: 8 },
    alertMessage: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 20 },
    alertButton: { backgroundColor: colors.primary, borderRadius: 4, paddingVertical: 14, alignItems: "center" },
    alertButtonText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
    alertButtons: { flexDirection: "row", gap: 12 },
    alertCancelBtn: { flex: 1, backgroundColor: colors.surfaceSecondary, borderRadius: 4, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor: colors.border },
    alertCancelText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text },
    alertDestructiveBtn: { flex: 1, backgroundColor: colors.error, borderRadius: 4, paddingVertical: 14, alignItems: "center" },
    alertDestructiveText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
  });
