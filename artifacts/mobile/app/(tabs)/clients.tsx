import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { useTheme } from "@/contexts/ThemeContext";
import { useClients } from "@/contexts/ClientsContext";
import type { Client } from "@/lib/types";

export default function ClientsScreen() {
  const insets = useSafeAreaInsets();
  const { clients, addClient, updateClient, deleteClient } = useClients();
  const { colors } = useTheme();
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [rate, setRate] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [fetchingLocation, setFetchingLocation] = useState(false);

  const openAddModal = () => {
    setEditingClient(null);
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setName(client.name);
    setAddress(client.address || "");
    setPhone(client.phone || "");
    setRate(client.hourly_rate.toString());
    setLatitude(client.latitude != null ? client.latitude.toString() : "");
    setLongitude(client.longitude != null ? client.longitude.toString() : "");
    setShowModal(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("Required", "Client name is required.");
      return;
    }
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (latitude.trim() && (isNaN(lat) || lat < -90 || lat > 90)) {
      Alert.alert("Invalid Latitude", "Latitude must be between -90 and 90.");
      return;
    }
    if (longitude.trim() && (isNaN(lng) || lng < -180 || lng > 180)) {
      Alert.alert("Invalid Longitude", "Longitude must be between -180 and 180.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const data = {
      name: name.trim(),
      address: address.trim() || null,
      phone: phone.trim() || null,
      hourly_rate: parseFloat(rate) || 0,
      latitude: isNaN(lat) ? null : lat,
      longitude: isNaN(lng) ? null : lng,
    };

    if (editingClient) {
      updateClient(editingClient.id, data);
    } else {
      addClient(data);
    }
    setShowModal(false);
    resetForm();
  };

  const resetForm = () => {
    setName("");
    setAddress("");
    setPhone("");
    setRate("");
    setLatitude("");
    setLongitude("");
    setEditingClient(null);
  };

  const handleUseCurrentLocation = async () => {
    setFetchingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location permission is required to use this feature.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLatitude(loc.coords.latitude.toFixed(7));
      setLongitude(loc.coords.longitude.toFixed(7));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Error", "Could not get your current location.");
    } finally {
      setFetchingLocation(false);
    }
  };

  const handleDelete = (client: Client) => {
    Alert.alert("Delete Client", `Remove ${client.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          deleteClient(client.id);
        },
      },
    ]);
  };

  const webTopPadding = Platform.OS === "web" ? 67 : 0;
  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[s.container, { paddingTop: webTopPadding }]}>
      <FlatList
        data={clients}
        keyExtractor={(item) => item.id}
        scrollEnabled={clients.length > 0}
        contentContainerStyle={[
          s.listContent,
          clients.length === 0 && s.emptyContainer,
        ]}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.clientCard}
            onPress={() => openEditModal(item)}
            activeOpacity={0.7}
          >
            <View style={s.avatar}>
              <Text style={s.avatarText}>{item.name.charAt(0)}</Text>
            </View>
            <View style={s.clientDetails}>
              <Text style={s.clientName}>{item.name}</Text>
              <Text style={s.clientMeta}>${item.hourly_rate.toFixed(2)}/hr</Text>
              {item.phone ? <Text style={s.clientMeta}>{item.phone}</Text> : null}
              {item.latitude != null && item.longitude != null ? (
                <View style={s.locationBadge}>
                  <Feather name="map-pin" size={11} color={colors.primary} />
                  <Text style={s.locationBadgeText}>Location saved</Text>
                </View>
              ) : null}
            </View>
            <View style={s.cardActions}>
              <Feather name="edit-2" size={16} color={colors.textSecondary} />
              <TouchableOpacity
                onPress={() => handleDelete(item)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Feather name="trash-2" size={16} color={colors.error} />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <Feather name="users" size={48} color={colors.textTertiary} />
            <Text style={s.emptyTitle}>No Clients Yet</Text>
            <Text style={s.emptySubtext}>Add your first client to get started</Text>
          </View>
        }
      />

      <TouchableOpacity
        style={[s.fab, { bottom: Platform.OS === "web" ? 100 : insets.bottom + 90 }]}
        onPress={openAddModal}
        activeOpacity={0.8}
        testID="add-client-btn"
      >
        <Feather name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet">
        <View style={[s.modalContainer, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>
              {editingClient ? "Edit Client" : "New Client"}
            </Text>
            <TouchableOpacity onPress={() => { setShowModal(false); resetForm(); }}>
              <Feather name="x" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={s.formScroll} contentContainerStyle={s.form}>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Name *</Text>
              <TextInput
                style={s.input}
                value={name}
                onChangeText={setName}
                placeholder="Client name"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Address</Text>
              <TextInput
                style={s.input}
                value={address}
                onChangeText={setAddress}
                placeholder="Street address"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Phone</Text>
              <TextInput
                style={s.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone number"
                placeholderTextColor={colors.textTertiary}
                keyboardType="phone-pad"
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Hourly Rate ($)</Text>
              <TextInput
                style={s.input}
                value={rate}
                onChangeText={setRate}
                placeholder="0.00"
                placeholderTextColor={colors.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>GPS Coordinates</Text>
              <View style={s.coordRow}>
                <TextInput
                  style={[s.input, s.coordInput]}
                  value={latitude}
                  onChangeText={setLatitude}
                  placeholder="Latitude"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={[s.input, s.coordInput]}
                  value={longitude}
                  onChangeText={setLongitude}
                  placeholder="Longitude"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
              <TouchableOpacity
                style={s.locationButton}
                onPress={handleUseCurrentLocation}
                activeOpacity={0.7}
                disabled={fetchingLocation}
              >
                {fetchingLocation ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Feather name="crosshair" size={16} color={colors.primary} />
                )}
                <Text style={s.locationButtonText}>
                  {fetchingLocation ? "Getting location..." : "Use current location"}
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={s.saveButton} onPress={handleSave} activeOpacity={0.8}>
              <Text style={s.saveButtonText}>
                {editingClient ? "Save Changes" : "Add Client"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    listContent: {
      padding: 16,
      gap: 10,
      paddingBottom: 100,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
    },
    clientCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 16,
      gap: 14,
      borderWidth: 1,
      borderColor: colors.borderLight,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    clientDetails: {
      flex: 1,
    },
    clientName: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    clientMeta: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.textSecondary,
      marginTop: 2,
    },
    locationBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 4,
    },
    locationBadgeText: {
      fontSize: 11,
      fontFamily: "Inter_500Medium",
      color: colors.primary,
    },
    cardActions: {
      gap: 14,
      alignItems: "center",
    },
    emptyState: {
      alignItems: "center",
      gap: 8,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.textSecondary,
      marginTop: 4,
    },
    emptySubtext: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.textTertiary,
    },
    fab: {
      position: "absolute",
      right: 20,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 6,
    },
    modalContainer: {
      flex: 1,
      backgroundColor: colors.background,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.text,
    },
    formScroll: {
      flex: 1,
    },
    form: {
      padding: 20,
      gap: 18,
      paddingBottom: 40,
    },
    field: {
      gap: 6,
    },
    fieldLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginLeft: 4,
    },
    input: {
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
    coordInput: {
      flex: 1,
    },
    locationButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.primaryLight,
      marginTop: 4,
    },
    locationButtonText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: colors.primary,
    },
    saveButton: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 18,
      alignItems: "center",
      marginTop: 8,
      shadowColor: colors.primary,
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
