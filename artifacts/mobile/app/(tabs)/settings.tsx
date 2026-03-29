import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, Alert, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopPadding = Platform.OS === "web" ? 67 : 0;

  const handleClearData = () => {
    Alert.alert("Clear All Data", "This will remove all clients and time entries. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear Data",
        style: "destructive",
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          await AsyncStorage.clear();
          Alert.alert("Done", "All data has been cleared. Restart the app to see changes.");
        },
      },
    ]);
  };

  const settingsItems = [
    {
      icon: "database" as const,
      title: "Supabase Sync",
      subtitle: "Connect to sync data across devices",
      onPress: () => Alert.alert("Coming Soon", "Supabase sync will be available once credentials are configured."),
    },
    {
      icon: "download" as const,
      title: "Export Data",
      subtitle: "Export time entries as CSV",
      onPress: () => Alert.alert("Coming Soon", "CSV export will be available in a future update."),
    },
    {
      icon: "trash-2" as const,
      title: "Clear All Data",
      subtitle: "Remove all clients and entries",
      onPress: handleClearData,
      destructive: true,
    },
  ];

  return (
    <View style={[styles.container, { paddingTop: webTopPadding }]}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>General</Text>
        {settingsItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={styles.settingsRow}
            onPress={item.onPress}
            activeOpacity={0.7}
          >
            <View style={[styles.iconContainer, item.destructive && styles.iconDestructive]}>
              <Feather
                name={item.icon}
                size={18}
                color={item.destructive ? Colors.light.error : Colors.light.primary}
              />
            </View>
            <View style={styles.settingsContent}>
              <Text style={[styles.settingsTitle, item.destructive && styles.destructiveText]}>
                {item.title}
              </Text>
              <Text style={styles.settingsSubtitle}>{item.subtitle}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.light.textTertiary} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.aboutCard}>
          <Text style={styles.appName}>Time Tracker</Text>
          <Text style={styles.version}>Version 1.0.0</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  section: {
    marginBottom: 28,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginLeft: 4,
    marginBottom: 4,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 14,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.light.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  iconDestructive: {
    backgroundColor: Colors.light.errorLight,
  },
  settingsContent: {
    flex: 1,
  },
  settingsTitle: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.text,
  },
  settingsSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  destructiveText: {
    color: Colors.light.error,
  },
  aboutCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  appName: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  version: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
});
