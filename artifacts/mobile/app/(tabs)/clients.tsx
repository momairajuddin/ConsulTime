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
  const [travelRate, setTravelRate] = useState("");
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ visible: boolean; client: Client } | null>(null);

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
    setTravelRate((client.travel_rate ?? 0).toString());
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    let lat: number | null = editingClient?.latitude ?? null;
    let lng: number | null = editingClient?.longitude ?? null;

    if (address.trim()) {
      try {
        const geocoded = await Location.geocodeAsync(address.trim());
        if (geocoded.length > 0) {
          lat = geocoded[0].latitude;
          lng = geocoded[0].longitude;
        }
      } catch {}
    }

    const data = {
      name: name.trim(),
      address: address.trim() || null,
      phone: phone.trim() || null,
      hourly_rate: parseFloat(rate) || 0,
      travel_rate: parseFloat(travelRate) || 0,
      latitude: lat,
      longitude: lng,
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
    setTravelRate("");
    setEditingClient(null);
  };

  const handleUseCurrentLocation = async () => {
    setFetchingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const reverseGeo = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      if (reverseGeo.length > 0) {
        const place = reverseGeo[0];
        const parts = [place.street, place.city, place.region, place.postalCode].filter(Boolean);
        if (parts.length > 0) {
          setAddress(parts.join(", "));
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
    } finally {
      setFetchingLocation(false);
    }
  };

  const handleDelete = (client: Client) => {
    setDeleteConfirm({ visible: true, client });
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
              <Text style={s.clientMeta}>${item.hourly_rate.toFixed(2)}/hr  •  Travel: ${(item.travel_rate ?? 0).toFixed(2)}/hr</Text>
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
                onChangeText={(t) => setRate(t.replace(/[^0-9.]/g, ""))}
                placeholder="0.00"
                placeholderTextColor={colors.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Travel Rate ($/hr)</Text>
              <TextInput
                style={s.input}
                value={travelRate}
                onChangeText={(t) => setTravelRate(t.replace(/[^0-9.]/g, ""))}
                placeholder="0.00"
                placeholderTextColor={colors.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>
            <TouchableOpacity style={s.saveButton} onPress={handleSave} activeOpacity={0.8}>
              <Text style={s.saveButtonText}>
                {editingClient ? "Save Changes" : "Add Client"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={deleteConfirm?.visible === true} animationType="fade" transparent>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 24, width: "100%", maxWidth: 340, gap: 12 }}>
            <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: colors.text, textAlign: "center" }}>Delete Client</Text>
            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: colors.textSecondary, textAlign: "center" }}>Remove {deleteConfirm?.client?.name}?</Text>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: colors.surfaceSecondary, borderRadius: 12, paddingVertical: 12, alignItems: "center" }}
                onPress={() => setDeleteConfirm(null)}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, backgroundColor: "#fee2e2", borderRadius: 12, paddingVertical: 12, alignItems: "center" }}
                onPress={() => {
                  if (deleteConfirm?.client) {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    deleteClient(deleteConfirm.client.id);
                  }
                  setDeleteConfirm(null);
                }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#dc2626" }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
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
