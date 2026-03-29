import React, { useState, useMemo } from "react";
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
  Switch,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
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
  const { colors, isDark, toggleTheme } = useTheme();
  const { logout, user, subscription, refreshSubscription, upgradeTier, cancelSubscription } = useAuth();
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const { hasPermission, isMonitoring, requestPermission, autoStopOnDistance, setAutoStopOnDistance } = useLocation();
  const { clients, addClient, updateClient, deleteClient } = useClients();
  const { timeEntries, predefinedNotes, addPredefinedNote, deletePredefinedNote } = useTimer();
  const { services, addService, deleteService } = useServices();

  const [activeSubScreen, setActiveSubScreen] = useState<SubScreen>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ visible: boolean; success: boolean; message: string }>({ visible: false, success: false, message: "" });
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showDeliveryChoice, setShowDeliveryChoice] = useState<{ month: number; year: number } | null>(null);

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
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [alertModal, setAlertModal] = useState<{ visible: boolean; title: string; message: string; onConfirm?: () => void; confirmText?: string; destructive?: boolean }>({ visible: false, title: "", message: "" });

  const showAlert = (title: string, message: string) => {
    setAlertModal({ visible: true, title, message });
  };
  const showConfirm = (title: string, message: string, onConfirm: () => void, confirmText = "Confirm", destructive = false) => {
    setAlertModal({ visible: true, title, message, onConfirm, confirmText, destructive });
  };

  const s = useMemo(() => createStyles(colors), [colors]);

  const handleLocationToggle = async () => {
    if (hasPermission) {
      showAlert("Location Active", "Location monitoring is already enabled.");
    } else {
      const granted = await requestPermission();
      if (granted) {
        showAlert("Enabled", "Location monitoring is now active.");
      } else {
        showAlert("Permission Denied", "Please enable location in your device settings.");
      }
    }
  };

  const handleClearData = () => {
    showConfirm("Clear All Data", "This will remove all clients and time entries. This cannot be undone.", async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      await AsyncStorage.clear();
      showAlert("Done", "All data has been cleared. Restart the app to see changes.");
    }, "Clear Data", true);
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

  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  const getMonthOptions = () => {
    const now = new Date();
    const options: { month: number; year: number; label: string }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      options.push({
        month: d.getMonth(),
        year: d.getFullYear(),
        label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
      });
    }
    return options;
  };

  const handleSendMonthlyReport = () => {
    setShowMonthPicker(true);
  };

  const handleSelectMonth = (month: number, year: number) => {
    setShowMonthPicker(false);
    setShowDeliveryChoice({ month, year });
  };

  const handleDelivery = async (method: "download" | "email") => {
    if (!showDeliveryChoice) return;
    const { month, year } = showDeliveryChoice;
    setShowDeliveryChoice(null);

    if (timeEntries.length === 0) {
      setReportFeedback({ visible: true, success: false, message: "There are no time entries to export." });
      return;
    }

    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (method === "download") {
      const success = await saveAndShareReport({ entries: timeEntries, clients, month, year });
      setSending(false);
      if (success) {
        setReportFeedback({ visible: true, success: true, message: `${monthNames[month]} ${year} report has been downloaded.` });
      } else {
        setReportFeedback({ visible: true, success: false, message: `No entries found for ${monthNames[month]} ${year}.` });
      }
    } else {
      const success = await emailMonthlyReport({ entries: timeEntries, clients, month, year }, user?.email);
      setSending(false);
      if (success) {
        setReportFeedback({ visible: true, success: true, message: `${monthNames[month]} ${year} report has been emailed to ${user?.email ?? "you"}.` });
      } else {
        setReportFeedback({ visible: true, success: false, message: `Could not send email. Try downloading instead.` });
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
      showAlert("Required", "Client name is required.");
      return;
    }
    const lat = parseFloat(clientLat);
    const lng = parseFloat(clientLng);
    if (clientLat.trim() && (isNaN(lat) || lat < -90 || lat > 90)) {
      showAlert("Invalid Latitude", "Latitude must be between -90 and 90.");
      return;
    }
    if (clientLng.trim() && (isNaN(lng) || lng < -180 || lng > 180)) {
      showAlert("Invalid Longitude", "Longitude must be between -180 and 180.");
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
        showAlert("Permission Denied", "Location permission is required.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setClientLat(loc.coords.latitude.toFixed(7));
      setClientLng(loc.coords.longitude.toFixed(7));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      showAlert("Error", "Could not get your current location.");
    } finally {
      setFetchingLocation(false);
    }
  };

  const handleAddService = () => {
    if (!serviceName.trim()) {
      showAlert("Required", "Service name is required.");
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
      showAlert("Required", "Note text is required.");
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
          colors={colors}
          s={s}
        >
          <FlatList
            data={clients}
            keyExtractor={(item) => item.id}
            contentContainerStyle={s.subListContent}
            renderItem={({ item }) => (
              <View style={s.manageCard}>
                <View style={s.manageCardAvatar}>
                  <Text style={s.manageCardAvatarText}>{item.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.manageCardTitle}>{item.name}</Text>
                  <Text style={s.manageCardSub}>${item.hourly_rate.toFixed(2)}/hr</Text>
                  {item.address ? <Text style={s.manageCardSub}>{item.address}</Text> : null}
                  {item.phone ? <Text style={s.manageCardSub}>{item.phone}</Text> : null}
                </View>
                <View style={s.manageCardActions}>
                  <TouchableOpacity onPress={() => handleEditClient(item)} style={s.actionBtn}>
                    <Feather name="edit-2" size={16} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      showConfirm("Delete", `Remove ${item.name}?`, () => deleteClient(item.id), "Delete", true);
                    }}
                    style={s.actionBtn}
                  >
                    <Feather name="trash-2" size={16} color={colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListEmptyComponent={
              <View style={s.subEmpty}>
                <Feather name="users" size={40} color={colors.textTertiary} />
                <Text style={s.subEmptyText}>No clients yet</Text>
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
          colors={colors}
          s={s}
        >
          <FlatList
            data={services}
            keyExtractor={(item) => item.id}
            contentContainerStyle={s.subListContent}
            renderItem={({ item }) => (
              <View style={s.manageCard}>
                <View style={[s.manageCardAvatar, { backgroundColor: colors.warningLight }]}>
                  <Feather name="briefcase" size={16} color={colors.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.manageCardTitle}>{item.name}</Text>
                  <Text style={s.manageCardSub}>${item.default_rate.toFixed(2)}/hr</Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    showConfirm("Delete", `Remove ${item.name}?`, () => deleteService(item.id), "Delete", true);
                  }}
                  style={s.actionBtn}
                >
                  <Feather name="trash-2" size={16} color={colors.error} />
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <View style={s.subEmpty}>
                <Feather name="briefcase" size={40} color={colors.textTertiary} />
                <Text style={s.subEmptyText}>No services yet</Text>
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
          colors={colors}
          s={s}
        >
          <FlatList
            data={predefinedNotes}
            keyExtractor={(item) => item}
            contentContainerStyle={s.subListContent}
            renderItem={({ item }) => (
              <View style={s.manageCard}>
                <View style={[s.manageCardAvatar, { backgroundColor: colors.successLight }]}>
                  <Feather name="message-square" size={16} color={colors.success} />
                </View>
                <Text style={[s.manageCardTitle, { flex: 1 }]}>{item}</Text>
                <TouchableOpacity
                  onPress={() => {
                    showConfirm("Delete", `Remove "${item}"?`, () => deletePredefinedNote(item), "Delete", true);
                  }}
                  style={s.actionBtn}
                >
                  <Feather name="trash-2" size={16} color={colors.error} />
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={
              <View style={s.subEmpty}>
                <Feather name="message-square" size={40} color={colors.textTertiary} />
                <Text style={s.subEmptyText}>No predefined notes</Text>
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
        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.addForm} keyboardShouldPersistTaps="handled">
          <FormField label="Name *" value={clientName} onChange={setClientName} placeholder="Client name" colors={colors} s={s} />
          <FormField label="Address" value={clientAddress} onChange={setClientAddress} placeholder="Street address" colors={colors} s={s} />
          <FormField label="Phone" value={clientPhone} onChange={setClientPhone} placeholder="Phone number" keyboardType="phone-pad" colors={colors} s={s} />
          <FormField label="Hourly Rate ($)" value={clientRate} onChange={setClientRate} placeholder="0.00" keyboardType="decimal-pad" colors={colors} s={s} />
          <View style={s.formField}>
            <Text style={s.formLabel}>GPS Coordinates</Text>
            <View style={s.coordRow}>
              <TextInput
                style={[s.formInput, { flex: 1 }]}
                value={clientLat}
                onChangeText={setClientLat}
                placeholder="Latitude"
                placeholderTextColor={colors.textTertiary}
                keyboardType="decimal-pad"
              />
              <TextInput
                style={[s.formInput, { flex: 1 }]}
                value={clientLng}
                onChangeText={setClientLng}
                placeholder="Longitude"
                placeholderTextColor={colors.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>
            <TouchableOpacity
              style={s.locationBtn}
              onPress={handleUseCurrentLocation}
              disabled={fetchingLocation}
              activeOpacity={0.7}
            >
              {fetchingLocation ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="crosshair" size={16} color={colors.primary} />
              )}
              <Text style={s.locationBtnText}>
                {fetchingLocation ? "Getting location..." : "Use current location"}
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.submitBtn} onPress={handleSaveClient} activeOpacity={0.8}>
            <Text style={s.submitBtnText}>{editingClientId ? "Update Client" : "Add Client"}</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }

    if (activeSubScreen === "services") {
      return (
        <View style={s.addForm}>
          <FormField label="Service Name *" value={serviceName} onChange={setServiceName} placeholder="e.g. Consultation" colors={colors} s={s} />
          <FormField label="Default Rate ($)" value={serviceRate} onChange={setServiceRate} placeholder="0.00" keyboardType="decimal-pad" colors={colors} s={s} />
          <TouchableOpacity style={s.submitBtn} onPress={handleAddService} activeOpacity={0.8}>
            <Text style={s.submitBtnText}>Add Service</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (activeSubScreen === "notes") {
      return (
        <View style={s.addForm}>
          <FormField label="Note Text *" value={newNote} onChange={setNewNote} placeholder="e.g. Follow-up required" colors={colors} s={s} />
          <TouchableOpacity style={s.submitBtn} onPress={handleAddNote} activeOpacity={0.8}>
            <Text style={s.submitBtnText}>Add Note</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return null;
  };

  if (activeSubScreen) {
    return (
      <View style={[s.container, { paddingTop: webTopPadding }]}>
        {renderSubScreen()}
        <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
          <View style={[s.container, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
            <View style={s.subHeader}>
              <TouchableOpacity onPress={() => { setShowAddModal(false); resetClientForm(); }}>
                <Feather name="x" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={s.subHeaderTitle}>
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
      style={[s.container, { paddingTop: webTopPadding }]}
      contentContainerStyle={s.scrollContent}
    >
      <View style={s.section}>
        <Text style={s.sectionTitle}>Management</Text>
        <SettingsRow
          icon="users"
          title="Manage Clients"
          subtitle={`${clients.length} client${clients.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("clients")}
          colors={colors}
          s={s}
        />
        <SettingsRow
          icon="briefcase"
          title="Onsite Services"
          subtitle={`${services.length} service${services.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("services")}
          colors={colors}
          s={s}
        />
        <SettingsRow
          icon="message-square"
          title="Predefined Notes"
          subtitle={`${predefinedNotes.length} quick note${predefinedNotes.length !== 1 ? "s" : ""}`}
          onPress={() => setActiveSubScreen("notes")}
          colors={colors}
          s={s}
        />
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>Subscription</Text>
        <TouchableOpacity
          style={[s.settingsRow, { flexDirection: "column", alignItems: "stretch", gap: 8 }]}
          onPress={() => { refreshSubscription(); setShowSubscriptionModal(true); }}
          activeOpacity={0.7}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={[s.iconCircle, { backgroundColor: colors.primaryLight }]}>
              <Feather name="award" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.settingsTitle}>
                {subscription?.tier === "monthly" ? "Monthly Pro" : subscription?.tier === "yearly" ? "Yearly Pro" : "Free Plan"}
              </Text>
              {subscription && subscription.tier === "free" ? (
                <Text style={s.settingsSubtitle}>
                  {subscription.remainingEntries} of {subscription.entriesPerMonth} entries remaining this month
                </Text>
              ) : subscription ? (
                <Text style={s.settingsSubtitle}>
                  Unlimited entries ·{" "}
                  {subscription.subscriptionEnd
                    ? `Renews ${new Date(subscription.subscriptionEnd).toLocaleDateString()}`
                    : "Active"}
                </Text>
              ) : null}
            </View>
            <Feather name="chevron-right" size={18} color={colors.textTertiary} />
          </View>
          {subscription?.tier === "free" && (
            <View style={{ backgroundColor: colors.primaryLight, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12, alignSelf: "flex-start", marginLeft: 42 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary }}>Upgrade for unlimited entries</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>Reports</Text>
        <SettingsRow
          icon="file-text"
          title="Send Monthly Report"
          subtitle=""
          onPress={handleSendMonthlyReport}
          loading={sending}
          colors={colors}
          s={s}
        />
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>App</Text>
        <View style={s.settingsRow}>
          <View style={s.iconContainer}>
            <Feather name={isDark ? "moon" : "sun"} size={18} color={colors.primary} />
          </View>
          <View style={s.settingsContent}>
            <Text style={s.settingsTitle}>Dark Mode</Text>
            <Text style={s.settingsSubtitle}>{isDark ? "On" : "Off"}</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.border, true: colors.primary + "80" }}
            thumbColor={isDark ? colors.primary : colors.surfaceSecondary}
          />
        </View>
        <SettingsRow
          icon="map-pin"
          title="Location Monitoring"
          subtitle={locationStatus}
          onPress={handleLocationToggle}
          rightElement={hasPermission ? <View style={s.activeDot} /> : undefined}
          colors={colors}
          s={s}
        />
        <View style={s.settingsRow}>
          <View style={s.iconContainer}>
            <Feather name="navigation" size={18} color={colors.primary} />
          </View>
          <View style={[s.settingsContent, { flex: 1 }]}>
            <Text style={s.settingsTitle}>Auto-Stop by Distance</Text>
            <Text style={s.settingsSubtitle}>Stop timer if more than 500 ft from client</Text>
          </View>
          <Switch
            value={autoStopOnDistance}
            onValueChange={(val) => {
              if (val && !hasPermission) {
                requestPermission().then((granted) => {
                  if (granted) setAutoStopOnDistance(true);
                  else showAlert("Permission Required", "Location access is needed for the distance auto-stop feature.");
                });
              } else {
                setAutoStopOnDistance(val);
              }
            }}
            trackColor={{ false: colors.border, true: colors.primary + "80" }}
            thumbColor={autoStopOnDistance ? colors.primary : colors.surfaceSecondary}
          />
        </View>
        <SettingsRow
          icon="share-2"
          title="Share App"
          subtitle="Tell others about Time Tracker"
          onPress={handleShareApp}
          colors={colors}
          s={s}
        />
        <SettingsRow
          icon="mail"
          title="Email Developer"
          subtitle="Send feedback or report a bug"
          onPress={handleEmailDeveloper}
          colors={colors}
          s={s}
        />
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>Data</Text>
        <SettingsRow
          icon="trash-2"
          title="Clear All Data"
          subtitle="Remove all clients and entries"
          onPress={handleClearData}
          destructive
          colors={colors}
          s={s}
        />
      </View>

      <View style={s.section}>
        <Text style={s.sectionTitle}>Account</Text>
        {user ? (
          <View style={[s.settingsRow, { paddingVertical: 12 }]}>
            <View style={s.iconContainer}>
              <Feather name="user" size={18} color={colors.primary} />
            </View>
            <View style={s.settingsContent}>
              <Text style={s.settingsTitle}>{user.email}</Text>
              <Text style={s.settingsSubtitle}>Signed in</Text>
            </View>
          </View>
        ) : null}
        <SettingsRow
          icon="log-out"
          title="Sign Out"
          subtitle="Log out of your account"
          onPress={() => setShowSignOutConfirm(true)}
          destructive
          colors={colors}
          s={s}
        />
      </View>

      <View style={s.aboutCard}>
        <Text style={s.appName}>Time Tracker</Text>
        <Text style={s.version}>Version 1.0.0</Text>
      </View>

      <Modal visible={showSignOutConfirm} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={s.monthPickerBox}>
            <Text style={s.feedbackTitle}>Sign Out</Text>
            <Text style={s.feedbackMessage}>Are you sure you want to sign out?</Text>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <TouchableOpacity
                style={[s.feedbackButton, { flex: 1, backgroundColor: colors.surfaceSecondary }]}
                onPress={() => setShowSignOutConfirm(false)}
                activeOpacity={0.8}
              >
                <Text style={[s.feedbackButtonText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.feedbackButton, { flex: 1, backgroundColor: "#fee2e2" }]}
                onPress={() => { setShowSignOutConfirm(false); logout(); }}
                activeOpacity={0.8}
              >
                <Text style={[s.feedbackButtonText, { color: "#dc2626" }]}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={alertModal.visible} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={s.monthPickerBox}>
            <Text style={s.feedbackTitle}>{alertModal.title}</Text>
            <Text style={s.feedbackMessage}>{alertModal.message}</Text>
            {alertModal.onConfirm ? (
              <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
                <TouchableOpacity
                  style={[s.feedbackButton, { flex: 1, backgroundColor: colors.surfaceSecondary }]}
                  onPress={() => setAlertModal({ visible: false, title: "", message: "" })}
                  activeOpacity={0.8}
                >
                  <Text style={[s.feedbackButtonText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.feedbackButton, { flex: 1, backgroundColor: alertModal.destructive ? "#fee2e2" : colors.primary }]}
                  onPress={() => { setAlertModal({ visible: false, title: "", message: "" }); alertModal.onConfirm?.(); }}
                  activeOpacity={0.8}
                >
                  <Text style={[s.feedbackButtonText, { color: alertModal.destructive ? "#dc2626" : "#fff" }]}>{alertModal.confirmText || "Confirm"}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[s.feedbackButton, { backgroundColor: colors.primary, marginTop: 8 }]}
                onPress={() => setAlertModal({ visible: false, title: "", message: "" })}
                activeOpacity={0.8}
              >
                <Text style={[s.feedbackButtonText, { color: "#fff" }]}>OK</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showSubscriptionModal} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={[s.monthPickerBox, { maxWidth: 380 }]}>
            <Text style={[s.feedbackTitle, { marginBottom: 4 }]}>Choose Your Plan</Text>
            <Text style={[s.feedbackMessage, { marginBottom: 16 }]}>
              {subscription?.tier === "free"
                ? "Unlock unlimited time entries"
                : `You're on the ${subscription?.tier === "monthly" ? "Monthly" : "Yearly"} plan`}
            </Text>

            <TouchableOpacity
              style={[s.planCard, subscription?.tier === "free" && s.planCardActive]}
              activeOpacity={0.8}
              disabled
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[s.planName, { color: colors.text }]}>Free</Text>
                <Text style={[s.planPrice, { color: colors.textSecondary }]}>$0</Text>
              </View>
              <Text style={[s.planDesc, { color: colors.textSecondary }]}>10 entries per month</Text>
              {subscription?.tier === "free" && (
                <View style={[s.planBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary }}>Current Plan</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.planCard, subscription?.tier === "monthly" && s.planCardActive]}
              activeOpacity={0.7}
              disabled={upgrading}
              onPress={async () => {
                setUpgrading(true);
                try {
                  await upgradeTier("monthly");
                  setShowSubscriptionModal(false);
                  setReportFeedback({ visible: true, success: true, message: "Upgraded to Monthly Pro! Enjoy unlimited entries." });
                } catch (e: any) {
                  setReportFeedback({ visible: true, success: false, message: e.message || "Upgrade failed" });
                }
                setUpgrading(false);
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[s.planName, { color: colors.text }]}>Monthly</Text>
                <Text style={[s.planPrice, { color: colors.primary }]}>$19.99<Text style={{ fontSize: 13, color: colors.textSecondary }}>/mo</Text></Text>
              </View>
              <Text style={[s.planDesc, { color: colors.textSecondary }]}>Unlimited entries</Text>
              {subscription?.tier === "monthly" && (
                <View style={[s.planBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary }}>Current Plan</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.planCard, subscription?.tier === "yearly" && s.planCardActive, { borderColor: colors.primary }]}
              activeOpacity={0.7}
              disabled={upgrading}
              onPress={async () => {
                setUpgrading(true);
                try {
                  await upgradeTier("yearly");
                  setShowSubscriptionModal(false);
                  setReportFeedback({ visible: true, success: true, message: "Upgraded to Yearly Pro! Enjoy unlimited entries." });
                } catch (e: any) {
                  setReportFeedback({ visible: true, success: false, message: e.message || "Upgrade failed" });
                }
                setUpgrading(false);
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[s.planName, { color: colors.text }]}>Yearly</Text>
                <Text style={[s.planPrice, { color: colors.primary }]}>$199<Text style={{ fontSize: 13, color: colors.textSecondary }}>/yr</Text></Text>
              </View>
              <Text style={[s.planDesc, { color: colors.textSecondary }]}>Unlimited entries · 2 months free</Text>
              <View style={[s.planBadge, { backgroundColor: "#dcfce7" }]}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#16a34a" }}>Best Value</Text>
              </View>
              {subscription?.tier === "yearly" && (
                <View style={[s.planBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary }}>Current Plan</Text>
                </View>
              )}
            </TouchableOpacity>

            {upgrading && <ActivityIndicator style={{ marginTop: 8 }} color={colors.primary} />}

            {subscription && subscription.tier !== "free" && (
              <TouchableOpacity
                style={[s.feedbackButton, { backgroundColor: "#fee2e2", marginTop: 12 }]}
                onPress={async () => {
                  setUpgrading(true);
                  try {
                    await cancelSubscription();
                    setShowSubscriptionModal(false);
                    setReportFeedback({ visible: true, success: true, message: "Subscription cancelled. You are now on the Free plan." });
                  } catch (e: any) {
                    setReportFeedback({ visible: true, success: false, message: e.message || "Cancel failed" });
                  }
                  setUpgrading(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={[s.feedbackButtonText, { color: "#dc2626" }]}>Cancel Subscription</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[s.feedbackButton, { backgroundColor: colors.surfaceSecondary, marginTop: 8 }]}
              onPress={() => setShowSubscriptionModal(false)}
              activeOpacity={0.8}
            >
              <Text style={[s.feedbackButtonText, { color: colors.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showMonthPicker} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={s.monthPickerBox}>
            <Text style={s.feedbackTitle}>Select Month</Text>
            <ScrollView style={s.monthList} contentContainerStyle={s.monthListContent}>
              {getMonthOptions().map((opt) => (
                <TouchableOpacity
                  key={`${opt.month}-${opt.year}`}
                  style={s.monthOption}
                  onPress={() => handleSelectMonth(opt.month, opt.year)}
                  activeOpacity={0.7}
                >
                  <Feather name="calendar" size={16} color={colors.primary} />
                  <Text style={s.monthOptionText}>{opt.label}</Text>
                  <Feather name="chevron-right" size={16} color={colors.textTertiary} />
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[s.feedbackButton, { backgroundColor: colors.surfaceSecondary, marginTop: 12 }]}
              onPress={() => setShowMonthPicker(false)}
              activeOpacity={0.8}
            >
              <Text style={[s.feedbackButtonText, { color: colors.text }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeliveryChoice !== null} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={s.monthPickerBox}>
            <Text style={s.feedbackTitle}>
              {showDeliveryChoice ? `${monthNames[showDeliveryChoice.month]} ${showDeliveryChoice.year}` : ""}
            </Text>
            <Text style={[s.feedbackMessage, { marginBottom: 16 }]}>How would you like to receive the report?</Text>
            <TouchableOpacity
              style={s.deliveryOption}
              onPress={() => handleDelivery("download")}
              activeOpacity={0.7}
            >
              <Feather name="download" size={20} color={colors.primary} />
              <Text style={s.monthOptionText}>Download Excel File</Text>
              <Feather name="chevron-right" size={16} color={colors.textTertiary} />
            </TouchableOpacity>
            <View style={{ height: 8 }} />
            <TouchableOpacity
              style={s.deliveryOption}
              onPress={() => handleDelivery("email")}
              activeOpacity={0.7}
            >
              <Feather name="mail" size={20} color={colors.primary} />
              <Text style={s.monthOptionText}>Email Report</Text>
              <Feather name="chevron-right" size={16} color={colors.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.feedbackButton, { backgroundColor: colors.surfaceSecondary, marginTop: 16 }]}
              onPress={() => setShowDeliveryChoice(null)}
              activeOpacity={0.8}
            >
              <Text style={[s.feedbackButtonText, { color: colors.text }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={reportFeedback.visible} animationType="fade" transparent>
        <View style={s.feedbackOverlay}>
          <View style={s.feedbackBox}>
            <Feather
              name={reportFeedback.success ? "check-circle" : "alert-circle"}
              size={40}
              color={reportFeedback.success ? colors.success : colors.warning}
              style={{ alignSelf: "center", marginBottom: 12 }}
            />
            <Text style={s.feedbackTitle}>
              {reportFeedback.success ? "Report Sent" : "Notice"}
            </Text>
            <Text style={s.feedbackMessage}>{reportFeedback.message}</Text>
            <TouchableOpacity
              style={[s.feedbackButton, { backgroundColor: reportFeedback.success ? colors.success : colors.primary }]}
              onPress={() => setReportFeedback({ ...reportFeedback, visible: false })}
              activeOpacity={0.8}
            >
              <Text style={s.feedbackButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  colors,
  s,
}: {
  icon: any;
  title: string;
  subtitle: string;
  onPress: () => void;
  destructive?: boolean;
  rightElement?: React.ReactNode;
  loading?: boolean;
  colors: any;
  s: any;
}) {
  return (
    <TouchableOpacity style={s.settingsRow} onPress={onPress} activeOpacity={0.7} disabled={loading}>
      <View style={[s.iconContainer, destructive && s.iconDestructive]}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Feather name={icon} size={18} color={destructive ? colors.error : colors.primary} />
        )}
      </View>
      <View style={s.settingsContent}>
        <Text style={[s.settingsTitle, destructive && s.destructiveText]}>{title}</Text>
        <Text style={s.settingsSubtitle}>{subtitle}</Text>
      </View>
      {rightElement ?? <Feather name="chevron-right" size={18} color={colors.textTertiary} />}
    </TouchableOpacity>
  );
}

function SubScreenWrapper({
  title,
  onBack,
  onAdd,
  children,
  colors,
  s,
}: {
  title: string;
  onBack: () => void;
  onAdd: () => void;
  children: React.ReactNode;
  colors: any;
  s: any;
}) {
  return (
    <View style={{ flex: 1 }}>
      <View style={s.subHeader}>
        <TouchableOpacity onPress={onBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.subHeaderTitle}>{title}</Text>
        <TouchableOpacity onPress={onAdd} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="plus" size={24} color={colors.primary} />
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
  colors,
  s,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  keyboardType?: "default" | "decimal-pad" | "phone-pad" | "number-pad";
  colors: any;
  s: any;
}) {
  return (
    <View style={s.formField}>
      <Text style={s.formLabel}>{label}</Text>
      <TextInput
        style={s.formInput}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        keyboardType={keyboardType}
      />
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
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
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginLeft: 4,
      marginBottom: 4,
    },
    settingsRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      gap: 14,
      borderWidth: 1,
      borderColor: colors.borderLight,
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
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    iconDestructive: {
      backgroundColor: colors.errorLight,
    },
    settingsContent: {
      flex: 1,
    },
    settingsTitle: {
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: colors.text,
    },
    settingsSubtitle: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      marginTop: 2,
    },
    destructiveText: {
      color: colors.error,
    },
    activeDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.success,
    },
    aboutCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 24,
      alignItems: "center",
      gap: 4,
      borderWidth: 1,
      borderColor: colors.borderLight,
      marginBottom: 20,
    },
    appName: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    version: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
    },
    subHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    subHeaderTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    subListContent: {
      padding: 16,
      gap: 8,
      paddingBottom: 100,
    },
    manageCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      gap: 12,
      borderWidth: 1,
      borderColor: colors.borderLight,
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
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    manageCardAvatarText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    manageCardTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    manageCardSub: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      marginTop: 1,
    },
    manageCardActions: {
      flexDirection: "row",
      gap: 8,
    },
    actionBtn: {
      padding: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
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
      color: colors.textTertiary,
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
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginLeft: 4,
    },
    formInput: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      fontFamily: "Inter_400Regular",
      color: colors.text,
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
      backgroundColor: colors.primaryLight,
      marginTop: 4,
    },
    locationBtnText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: colors.primary,
    },
    submitBtn: {
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 18,
      alignItems: "center",
      marginTop: 8,
      shadowColor: colors.primary,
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
    monthPickerBox: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      maxWidth: 340,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    monthList: {
      maxHeight: 360,
    },
    monthListContent: {
      gap: 4,
    },
    monthOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },
    monthOptionText: {
      flex: 1,
      fontSize: 16,
      fontFamily: "Inter_500Medium",
      color: colors.text,
    },
    planCard: {
      borderWidth: 1,
      borderColor: colors.borderLight,
      borderRadius: 14,
      padding: 14,
      marginBottom: 8,
      gap: 4,
    },
    planCardActive: {
      borderColor: colors.primary,
      borderWidth: 2,
      backgroundColor: colors.primaryLight,
    },
    planName: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
    },
    planPrice: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
    },
    planDesc: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
    },
    planBadge: {
      alignSelf: "flex-start",
      borderRadius: 6,
      paddingVertical: 3,
      paddingHorizontal: 8,
      marginTop: 4,
    },
    deliveryOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 16,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: colors.surfaceSecondary,
    },
    feedbackOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 32,
    },
    feedbackBox: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      width: "100%",
      maxWidth: 340,
      borderWidth: 1,
      borderColor: colors.borderLight,
    },
    feedbackTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
      textAlign: "center",
      marginBottom: 8,
    },
    feedbackMessage: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 20,
    },
    feedbackButton: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    feedbackButtonText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
