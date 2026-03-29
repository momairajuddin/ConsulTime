import React, { useState, useMemo, useCallback } from "react";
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
import { useTheme } from "@/contexts/ThemeContext";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

interface ManualTimeModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (startTime: Date, endTime: Date) => void;
}

export default function ManualTimeModal({ visible, onClose, onSubmit }: ManualTimeModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const now = new Date();
  const [validationError, setValidationError] = useState("");

  const [selectedDate, setSelectedDate] = useState(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth());
  const [calendarYear, setCalendarYear] = useState(now.getFullYear());

  const [startHour, setStartHour] = useState(String(now.getHours()).padStart(2, "0"));
  const [startMinute, setStartMinute] = useState("00");
  const [endHour, setEndHour] = useState(String(now.getHours()).padStart(2, "0"));
  const [endMinute, setEndMinute] = useState(String(now.getMinutes()).padStart(2, "0"));

  const s = useMemo(() => createStyles(colors), [colors]);

  const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
  const firstDay = getFirstDayOfMonth(calendarYear, calendarMonth);

  const calendarDays = useMemo(() => {
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(d);
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [firstDay, daysInMonth]);

  const goToPrevMonth = useCallback(() => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear((y) => y - 1);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  }, [calendarMonth]);

  const goToNextMonth = useCallback(() => {
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear((y) => y + 1);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  }, [calendarMonth]);

  const handleDayPress = useCallback((day: number) => {
    const newDate = new Date(calendarYear, calendarMonth, day);
    setSelectedDate(newDate);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [calendarYear, calendarMonth]);

  const formattedSelectedDate = useMemo(() => {
    return selectedDate.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [selectedDate]);

  const handleSubmit = () => {
    const sH = parseInt(startHour, 10);
    const sM = parseInt(startMinute, 10);
    const eH = parseInt(endHour, 10);
    const eM = parseInt(endMinute, 10);

    if (isNaN(sH) || isNaN(sM) || isNaN(eH) || isNaN(eM)) {
      setValidationError("Please enter valid hours and minutes.");
      return;
    }
    if (sH < 0 || sH > 23 || eH < 0 || eH > 23 || sM < 0 || sM > 59 || eM < 0 || eM > 59) {
      setValidationError("Hours must be 0-23 and minutes must be 0-59.");
      return;
    }

    const start = new Date(selectedDate);
    start.setHours(sH, sM, 0, 0);
    const end = new Date(selectedDate);
    end.setHours(eH, eM, 0, 0);

    if (end <= start) {
      setValidationError("End time must be after start time.");
      return;
    }
    setValidationError("");

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onSubmit(start, end);
  };

  const today = new Date();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[s.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
        <View style={s.header}>
          <Text style={s.title}>Specify Time</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Feather name="x" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scrollView} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.calendarCard}>
            <View style={s.calendarHeader}>
              <TouchableOpacity onPress={goToPrevMonth} style={s.calendarNavBtn} activeOpacity={0.7}>
                <Feather name="chevron-left" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={s.calendarTitle}>
                {MONTH_NAMES[calendarMonth]} {calendarYear}
              </Text>
              <TouchableOpacity onPress={goToNextMonth} style={s.calendarNavBtn} activeOpacity={0.7}>
                <Feather name="chevron-right" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={s.weekdayRow}>
              {WEEKDAYS.map((wd) => (
                <View key={wd} style={s.weekdayCell}>
                  <Text style={s.weekdayText}>{wd}</Text>
                </View>
              ))}
            </View>

            <View style={s.daysGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={s.dayCell} />;
                }
                const cellDate = new Date(calendarYear, calendarMonth, day);
                const isSelected = isSameDay(cellDate, selectedDate);
                const isToday = isSameDay(cellDate, today);

                return (
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[
                      s.dayCell,
                      isToday && !isSelected && s.dayCellToday,
                      isSelected && s.dayCellSelected,
                    ]}
                    onPress={() => handleDayPress(day)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        s.dayText,
                        isToday && !isSelected && s.dayTextToday,
                        isSelected && s.dayTextSelected,
                      ]}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={s.selectedDateBadge}>
            <Feather name="calendar" size={14} color={colors.primary} />
            <Text style={s.selectedDateText}>{formattedSelectedDate}</Text>
          </View>

          <View style={s.timeSection}>
            <Text style={s.label}>Start Time</Text>
            <View style={s.timeInputRow}>
              <View style={s.timeInputWrapper}>
                <TextInput
                  style={s.timeInput}
                  value={startHour}
                  onChangeText={(t) => setStartHour(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="HH"
                  placeholderTextColor={colors.textTertiary}
                  testID="start-hour"
                />
                <Text style={s.timeLabel}>hr</Text>
              </View>
              <Text style={s.timeSeparator}>:</Text>
              <View style={s.timeInputWrapper}>
                <TextInput
                  style={s.timeInput}
                  value={startMinute}
                  onChangeText={(t) => setStartMinute(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="MM"
                  placeholderTextColor={colors.textTertiary}
                  testID="start-minute"
                />
                <Text style={s.timeLabel}>min</Text>
              </View>
            </View>
          </View>

          <View style={s.timeSection}>
            <Text style={s.label}>End Time</Text>
            <View style={s.timeInputRow}>
              <View style={s.timeInputWrapper}>
                <TextInput
                  style={s.timeInput}
                  value={endHour}
                  onChangeText={(t) => setEndHour(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="HH"
                  placeholderTextColor={colors.textTertiary}
                  testID="end-hour"
                />
                <Text style={s.timeLabel}>hr</Text>
              </View>
              <Text style={s.timeSeparator}>:</Text>
              <View style={s.timeInputWrapper}>
                <TextInput
                  style={s.timeInput}
                  value={endMinute}
                  onChangeText={(t) => setEndMinute(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="MM"
                  placeholderTextColor={colors.textTertiary}
                  testID="end-minute"
                />
                <Text style={s.timeLabel}>min</Text>
              </View>
            </View>
          </View>

          {validationError ? (
            <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: "#dc2626", textAlign: "center", marginBottom: 8 }}>{validationError}</Text>
          ) : null}

          <TouchableOpacity style={s.submitButton} onPress={handleSubmit} activeOpacity={0.8} testID="submit-time">
            <Feather name="check" size={20} color="#fff" />
            <Text style={s.submitText}>Confirm Time</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    title: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.text },
    scrollView: { flex: 1 },
    content: { padding: 20, gap: 20, paddingBottom: 40 },
    calendarCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.borderLight, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
    calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    calendarNavBtn: { padding: 6, borderRadius: 8, backgroundColor: colors.surfaceSecondary },
    calendarTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.text },
    weekdayRow: { flexDirection: "row", marginBottom: 6 },
    weekdayCell: { flex: 1, alignItems: "center", paddingVertical: 4 },
    weekdayText: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.textTertiary, textTransform: "uppercase" },
    daysGrid: { flexDirection: "row", flexWrap: "wrap" },
    dayCell: { width: "14.28%", alignItems: "center", justifyContent: "center", paddingVertical: 8 },
    dayCellToday: { borderRadius: 20, borderWidth: 1.5, borderColor: colors.primary },
    dayCellSelected: { borderRadius: 20, backgroundColor: colors.primary },
    dayText: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.text },
    dayTextToday: { fontFamily: "Inter_600SemiBold", color: colors.primary },
    dayTextSelected: { fontFamily: "Inter_600SemiBold", color: "#fff" },
    selectedDateBadge: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primaryLight, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
    selectedDateText: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.primaryDark },
    timeSection: { gap: 10 },
    label: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5 },
    timeInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    timeInputWrapper: { flex: 1, alignItems: "center", gap: 4 },
    timeInput: { width: "100%", backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, fontSize: 32, fontFamily: "Inter_600SemiBold", color: colors.text, textAlign: "center", paddingVertical: 16 },
    timeLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.textTertiary },
    timeSeparator: { fontSize: 32, fontFamily: "Inter_700Bold", color: colors.textSecondary, marginBottom: 18 },
    submitButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 18, gap: 8, marginTop: 8, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    submitText: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: "#fff" },
  });
