import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  Modal,
  TextInput,
  FlatList,
  ScrollView,
  Linking,
  Share,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";
import { useLocation } from "@/contexts/LocationContext";
import { useClients } from "@/contexts/ClientsContext";
import { useTimer } from "@/contexts/TimerContext";
import { useServices } from "@/contexts/ServicesContext";
import { emailMonthlyReport, saveAndShareReport } from "@/lib/exportReport";
import type { Client } from "@/lib/types";

type SubScreen = null | "clients" | "services" | "notes";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopPadding = Platform.OS === "web" ? 67 : 0;
  const { hasPermission, isMonitoring, requestPermission } = useLocation();
  const { clients, addClient, updateClient, deleteClient } = useClients();
  const { timeEntries, predefinedNotes, addPredefinedNote, deletePredefinedNote } = useTimer();
  const { services, addService, deleteService } = useServices();

  const [activeSubScreen, setActiveSubScreen] = useState<SubScreen>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [sending, setSending] = useState(false);

  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientRate, setClientRate] = useState("");
  const [clientLat, setClientLat] = useState("");
  const [clientLng, setClientLng] = useState("");
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);

  const [serviceName, setServiceName] = useState("");
  const [serviceRate, setServiceRate] = useState("");

  const [newNote, setNewNote] = useState("");

  const handleLocationToggle = async () => {
    if (hasPermission) {
      Alert.alert("Location Active", "Location monitoring is already enabled.");
    } else {
      const granted = await requestPermission();
      if (granted) {
        Alert.alert("Enabled", "Location monitoring is now active.");
      } else {
        Alert.alert("Permission Denied", "Please enable location in your device settings.");
      }
    }
  };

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

  const handleShareApp = async () => {
    try {
      await Share.share({
        message: "Check out Time Tracker — a simple app for tracking billable hours!",
      });
    } catch {}
  };

  const handleEmailDeveloper = () => {
    Linking.openURL("mailto:developer@example.com?subject=Time%20Tracker%20Feedback");
  };

  const handleSendMonthlyReport = async () => {
    const now = new Date();
    const month = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

    if (timeEntries.length === 0) {
      Alert.alert("No Data", "There are no time entries to export.");
      return;
    }

    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const success = await emailMonthlyReport({ entries: timeEntries, clients, month, year });
    setSending(false);

    if (!success) {
      const fallback = await saveAndShareReport({ entries: timeEntries, clients, month, year });
      if (!fallback) {
        Alert.alert("No Entries", "No entries found for last month.");
      }
    }
  };

  const resetClientForm = () => {
    setClientName("");
    setClientAddress("");
    setClientPhone("");
    setClientRate("");
    setClientLat("");
    setClientLng("");
    setEditingClientId(null);
  };

  const handleSaveClient = () => {
    if (!clientName.trim()) {
      Alert.alert("Required", "Client name is required.");
      return;
    }
    const lat = parseFloat(clientLat);
    const lng = parseFloat(clientLng);
    if (clientLat.trim() && (isNaN(lat) || lat < -90 || lat > 90)) {
      Alert.alert("Invalid Latitude", "Latitude must be between -90 and 90.");
      return;
    }
    if (clientLng.trim() && (isNaN(lng) || lng < -180 || lng > 180)) {
      Alert.alert("Invalid Longitude", "Longitude must be between -180 and 180.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    if (editingClientId) {
      updateClient(editingClientId, {
        name: clientName.trim(),
        address: clientAddress.trim() || null,
        phone: clientPhone.trim() || null,
        hourly_rate: parseFloat(clientRate) || 0,
        latitude: isNaN(lat) ? null : lat,
        longitude: isNaN(lng) ? null : lng,
      });
    } else {
      addClient({
        name: clientName.trim(),
        address: clientAddress.trim() || null,
        phone: clientPhone.trim() || null,
        hourly_rate: parseFloat(clientRate) || 0,
        latitude: isNaN(lat) ? null : lat,
        longitude: isNaN(lng) ? null : lng,
      });
    }
    setShowAddModal(false);
    resetClientForm();
  };

  const handleEditClient = (c: Client) => {
    setEditingClientId(c.id);
    setClientName(c.name);
    setClientAddress(c.address ?? "");
    setClientPhone(c.phone ?? "");
    setClientRate(c.hourly_rate.toString());
    setClientLat(c.latitude?.toString() ?? "");
    setClientLng(c.longitude?.toString() ?? "");
    setShowAddModal(true);
  };

  const handleUseCurrentLocation = async () => {
    setFetchingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location permission is required.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setClientLat(loc.coords.latitude.toFixed(7));
      setClientLng(loc.coords.longitude.toFixed(7));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Error", "Could not get your current location.");
    } finally {
      setFetchingLocation(false);
    }
  };

  const handleAddService = () => {
    if (!serviceName.trim()) {
      Alert.alert("Required", "Service name is required.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addService(serviceName.trim(), parseFloat(serviceRate) || 0);
    setServiceName("");
    setServiceRate("");
    setShowAddModal(false);
  };

  const handleAddNote = () => {
    if (!newNote.trim()) {
      Alert.alert("Required", "Note text is required.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addPredefinedNote(newNote.trim());
    setNewNote("");
    setShowAddModal(false);
  };

  const locationStatus = hasPermission
    ? isMonitoring ? "Active" : "Enabled"
    : "Disabled";

  const renderSubScreen = () => {
    if (activeSubScreen === "clients") {
      return (
        <SubScreenWrapper
          title="Manage Clients"
          onBack={() => setActiveSubScreen(null)}
          onAdd={() => { resetClientForm(); setShowAddModal(true); }}
          insets={insets}
        >
          <FlatList
            data={clients}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.subListContent}
            renderItem={({ item }) => (
              <View style={styles.manageCard}>
                <View style={styles.manageCardAvatar}>
                  <Text style={styles.manageCardAvatarText}>{item.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.manageCardTitle}>{item.name}</Text>
                  <Text style={styles.manageCardSub}>${item.hourly_rate.toFixed(2)}/hr</Text>
                  {item.address ? <Text style={styles.manageCardSub}>{item.address}</Text> : null}
                  {item.phone ? <Text style={styles.manageCardSub}>{item.phone}</Text> : null}
                </View>
                <View style={styles.manageCardActions}>
                  <TouchableOpacity onPress={() => handleEditClient(item)} style={styles.actionBtn}>
                    <Feather name="edit-2" size={16} color={Colors.light.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert("Delete", `Remove ${item.name}?`, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete", style: "destructive", onPress: () => deleteClient(item.id) },
                      ]);
                    }}
                    style={styles.actionBtn}
                  >
                    <Feather name="trash-2" size={16} color={Colors.light.error} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.subEmpty}>
                <Feather name="users" size={40} color={Colors.light.textTertiary} />
                <Text style={styles.subEmptyText}>No clients yet</Text>
              </View>
            }
          />
        </SubScreenWrapper>
      );
    }

    if (activeSubScreen === "services") {
      return (
        <SubScreenWrapper
          title="Onsite Services"
          onBack={() => setActiveSubScreen(null)}
          onAdd={() => { setServiceName(""); setServiceRate(""); setShowAddModal(true); }}
          insets={insets}
        >
          <FlatList
            data={services}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.subListContent}
            renderItem={({ item }) => (
              <View style={styles.manageCard}>
                <View style={[styles.manageCardAvatar, { backgroundColor: Colors.light.warningLight }]}>
                  <Feather name="briefcase" size={16} color={Colors.light.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.manageCardTitle}>{item.name}</Text>
                  <Text style={styles.manageCardSub}>${item.default_rate.toFixed(2)}/hr</Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    Alert.alert("Delete", `Remove ${item.name}?`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => deleteService(item.id) },
                    ]);
                  }}
                  style={styles.actionBtn}
                >
                  <Feather name="trash-2" size={16} color={Colors.light.error} />
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.subEmpty}>
                <Feather name="briefcase" size={40} color={Colors.light.textTertiary} />
                <Text style={styles.subEmptyText}>No services yet</Text>
              </View>
            }
          />
        </SubScreenWrapper>
      );
    }

    if (activeSubScreen === "notes") {
      return (
        <SubScreenWrapper
          title="Predefined Notes"
          onBack={() => setActiveSubScreen(null)}
          onAdd={() => { setNewNote(""); setShowAddModal(true); }}
          insets={insets}
        >
          <FlatList
            data={predefinedNotes}
            keyExtractor={(item) => item}
            contentContainerStyle={styles.subListContent}
            renderItem={({ item }) => (
              <View style={styles.manageCard}>
                <View style={[styles.manageCardAvatar, { backgroundColor: Colors.light.successLight }]}>
                  <Feather name="message-square" size={16} color={Colors.light.success} />
                </View>
                <Text style={[styles.manageCardTitle, { flex: 1 }]}>{item}</Text>
                <TouchableOpacity
                  onPress={() => {
                    Alert.alert("Delete", `Remove "${item}"?`, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => deletePredefinedNote(item) },
                    ]);
                  }}
                  style={styles.actionBtn}
                >
                  <Feather name="trash-2" size={16} color={Colors.light.error} />
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.subEmpty}>
                <Feather name="message-square" size={40} color={Colors.light.textTertiary} />
                <Text style={styles.subEmptyText}>No predefined notes</Text>
              </View>
            }
          />
        </SubScreenWrapper>
      );
    }

    return null;
  };

  const renderAddModal = () => {
    if (activeSubScreen === "clients") {
      return (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.addForm} keyboardShouldPersistTaps="handled">
          <FormField label="Name *" value={clientName} onChange={setClientName} placeholder="Client name" />
          <FormField label="Address" value={clientAddress} onChange={setClientAddress} placeholder="Street address" />
          <FormField label="Phone" value={clientPhone} onChange={setClientPhone} placeholder="Phone number" keyboardType="phone-pad" />
          <FormField label="Hourly Rate ($)" value={clientRate} onChange={setClientRate} placeholder="0.00" keyboardType="decimal-pad" />
          <View style={styles.formField}>
            <Text style={styles.formLabel}>GPS Coordinates</Text>
            <View style={styles.coordRow}>
              <TextInput
                style={[styles.formInput, { flex: 1 }]}
                value={clientLat}
                onChangeText={setClientLat}
                placeholder="Latitude"
                placeholderTextColor={Colors.light.textTertiary}
                keyboardType="decimal-pad"
              />
              <TextInput
                style={[styles.formInput, { flex: 1 }]}
                value={clientLng}
                onChangeText={setClientLng}
                placeholder="Longitude"
                placeholderTextColor={Colors.light.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>
            <TouchableOpacity
              style={styles.locationBtn}
              onPress={handleUseCurrentLocation}
              disabled={fetchingLocation}
              activeOpacity={0.7}
            >
              {fetchingLocation ? (
                <ActivityIndicator size="small" color={Colors.light.primary} />
              ) : (
                <Feather name="crosshair" size={16} color={Colors.light.primary} />
              )}
              <Text style={styles.locationBtnText}>
                {fetchingLocation ? "Getting location..." : "Use current location"}
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.submitBtn} onPress={handleSaveClient} activeOpacity={0.8}>
            <Text style={styles.submitBtnText}>{editingClientId ? "Update Client" : "Add Client"}</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }

    if (activeSubScreen === "services") {
      return (
        <View style={styles.addForm}>
          <FormField label="Service Name *" value={serviceName} onChange={setServiceName} placeholder="e.g. Consultation" />
          <FormField label="Default Rate ($)" value={serviceRate} onChange={setServiceRate} placeholder="0.00" keyboardType="decimal-pad" />
          <TouchableOpacity style={styles.submitBtn} onPress={handleAddService} activeOpacity={0.8}>
            <Text style={styles.submitBtnText}>Add Service</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (activeSubScreen === "notes") {
      return (
        <View style={styles.addForm}>
          <FormField label="Note Text *" value={newNote} onChange={setNewNote} placeholder="e.g. Follow-up required" />
          <TouchableOpacity style={styles.submitBtn} onPress={handleAddNote} activeOpacity={0.8}>
            <Text style={styles.submitBtnText}>Add Note</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return null;
  };

  if (activeSubScreen) {
    return (
      <View style={[styles.container, { paddingTop: webTopPadding }]}>
        {renderSubScreen()}
        <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
          <View style={[styles.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
            <View style={styles.subHeader}>
              <TouchableOpacity onPress={() => { setShowAddModal(false); resetClientForm(); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </TouchableOpacity>
              <Text style={styles.subHeaderTitle}>
                {activeSubScreen === "clients" ? (editingClientId ? "Edit Client" : "New Client") :
                 activeSubScreen === "services" ? "New Service" : "New Note"}
              </Text>
              <View style={{ width: 24 }} />
            </View>
            {renderAddModal()}
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { paddingTop: webTopPadding }]}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Management</Text>
        <SettingsRow
          icon="users"
          title="Manage Clients"
          subtitle={`${clients.length} client${clients.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("clients")}
        />
        <SettingsRow
          icon="briefcase"
          title="Onsite Services"
          subtitle={`${services.length} service${services.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("services")}
        />
        <SettingsRow
          icon="message-square"
          title="Predefined Notes"
          subtitle={`${predefinedNotes.length} quick note${predefinedNotes.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("notes")}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reports</Text>
        <SettingsRow
          icon="file-text"
          title="Send Monthly Report"
          subtitle="Email last month's report as Excel"
          onPress={handleSendMonthlyReport}
          loading={sending}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App</Text>
        <SettingsRow
          icon="map-pin"
          title="Location Monitoring"
          subtitle={locationStatus}
          onPress={handleLocationToggle}
          rightElement={hasPermission ? <View style={styles.activeDot} /> : undefined}
        />
        <SettingsRow
          icon="share-2"
          title="Share App"
          subtitle="Tell others about Time Tracker"
          onPress={handleShareApp}
        />
        <SettingsRow
          icon="mail"
          title="Email Developer"
          subtitle="Send feedback or report a bug"
          onPress={handleEmailDeveloper}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data</Text>
        <SettingsRow
          icon="trash-2"
          title="Clear All Data"
          subtitle="Remove all clients and entries"
          onPress={handleClearData}
          destructive
        />
      </View>

      <View style={styles.aboutCard}>
        <Text style={styles.appName}>Time Tracker</Text>
        <Text style={styles.version}>Version 1.0.0</Text>
      </View>
    </ScrollView>
  );
}

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  destructive,
  rightElement,
  loading,
}: {
  icon: any;
  title: string;
  subtitle: string;
  onPress: () => void;
  destructive?: boolean;
  rightElement?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.settingsRow} onPress={onPress} activeOpacity={0.7} disabled={loading}>
      <View style={[styles.iconContainer, destructive && styles.iconDestructive]}>
        {loading ? (
          <ActivityIndicator size="small" color={Colors.light.primary} />
        ) : (
          <Feather name={icon} size={18} color={destructive ? Colors.light.error : Colors.light.primary} />
        )}
      </View>
      <View style={styles.settingsContent}>
        <Text style={[styles.settingsTitle, destructive && styles.destructiveText]}>{title}</Text>
        <Text style={styles.settingsSubtitle}>{subtitle}</Text>
      </View>
      {rightElement ?? <Feather name="chevron-right" size={18} color={Colors.light.textTertiary} />}
    </TouchableOpacity>
  );
}

function SubScreenWrapper({
  title,
  onBack,
  onAdd,
  children,
  insets,
}: {
  title: string;
  onBack: () => void;
  onAdd: () => void;
  children: React.ReactNode;
  insets: { top: number; bottom: number };
}) {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={onBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={24} color={Colors.light.text} />
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>{title}</Text>
        <TouchableOpacity onPress={onAdd} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="plus" size={24} color={Colors.light.primary} />
        </TouchableOpacity>
      </View>
      {children}
    </View>
  );
}

function FormField({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  keyboardType?: "default" | "decimal-pad" | "phone-pad" | "number-pad";
}) {
  return (
    <View style={styles.formField}>
      <Text style={styles.formLabel}>{label}</Text>
      <TextInput
        style={styles.formInput}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.light.textTertiary}
        keyboardType={keyboardType}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 120,
  },
  section: {
    marginBottom: 24,
    gap: 8,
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
    borderRadius: 16,
    padding: 14,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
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
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.light.success,
  },
  aboutCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    marginBottom: 20,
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
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  subHeaderTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  subListContent: {
    padding: 16,
    gap: 8,
    paddingBottom: 100,
  },
  manageCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  manageCardAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  manageCardAvatarText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primary,
  },
  manageCardTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  manageCardSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  manageCardActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.surfaceSecondary,
  },
  subEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 8,
  },
  subEmptyText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
  },
  addForm: {
    padding: 20,
    gap: 18,
  },
  formField: {
    gap: 6,
  },
  formLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginLeft: 4,
  },
  formInput: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
  },
  coordRow: {
    flexDirection: "row",
    gap: 10,
  },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.light.primaryLight,
    marginTop: 4,
  },
  locationBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primary,
  },
  submitBtn: {
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    marginTop: 8,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
