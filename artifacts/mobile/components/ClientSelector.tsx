import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/contexts/ThemeContext";
import type { Client } from "@/lib/types";

interface ClientSelectorProps {
  clients: Client[];
  selectedClient: Client | null;
  onSelect: (client: Client) => void;
}

export default function ClientSelector({ clients, selectedClient, onSelect }: ClientSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const filtered = clients.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (client: Client) => {
    onSelect(client);
    setIsOpen(false);
    setSearch("");
  };

  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <>
      <TouchableOpacity
        style={s.selector}
        onPress={() => setIsOpen(true)}
        activeOpacity={0.7}
        testID="client-selector"
      >
        <View style={s.selectorContent}>
          <Feather name="user" size={20} color={colors.textSecondary} />
          <Text
            style={[
              s.selectorText,
              !selectedClient && s.selectorPlaceholder,
            ]}
            numberOfLines={1}
          >
            {selectedClient ? selectedClient.name : "Select a client"}
          </Text>
        </View>
        <Feather name="chevron-down" size={20} color={colors.textSecondary} />
      </TouchableOpacity>

      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet">
        <View style={[s.modalContainer, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>Select Client</Text>
            <TouchableOpacity
              onPress={() => {
                setIsOpen(false);
                setSearch("");
              }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Feather name="x" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={s.searchContainer}>
            <Feather name="search" size={18} color={colors.textTertiary} />
            <TextInput
              style={s.searchInput}
              placeholder="Search clients..."
              placeholderTextColor={colors.textTertiary}
              value={search}
              onChangeText={setSearch}
              autoFocus
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Feather name="x-circle" size={18} color={colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            scrollEnabled={filtered.length > 0}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  s.clientRow,
                  selectedClient?.id === item.id && s.clientRowSelected,
                ]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
              >
                <View style={s.clientAvatar}>
                  <Text style={s.clientAvatarText}>
                    {item.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={s.clientInfo}>
                  <Text style={s.clientName}>{item.name}</Text>
                  <Text style={s.clientRate}>
                    ${item.hourly_rate.toFixed(2)}/hr
                  </Text>
                </View>
                {selectedClient?.id === item.id && (
                  <Feather name="check" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={s.emptyState}>
                <Feather name="users" size={40} color={colors.textTertiary} />
                <Text style={s.emptyText}>No clients found</Text>
              </View>
            }
            contentContainerStyle={filtered.length === 0 ? s.emptyContainer : undefined}
          />
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    selector: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 16, borderWidth: 1, borderColor: colors.border, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
    selectorContent: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    selectorText: { fontSize: 16, fontFamily: "Inter_500Medium", color: colors.text, flex: 1 },
    selectorPlaceholder: { color: colors.textTertiary },
    modalContainer: { flex: 1, backgroundColor: colors.background },
    modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.text },
    searchContainer: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceSecondary, marginHorizontal: 20, marginVertical: 12, borderRadius: 12, paddingHorizontal: 12, gap: 8 },
    searchInput: { flex: 1, fontSize: 16, fontFamily: "Inter_400Regular", color: colors.text, paddingVertical: 12 },
    clientRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, gap: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    clientRowSelected: { backgroundColor: colors.primaryLight },
    clientAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" },
    clientAvatarText: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.primary },
    clientInfo: { flex: 1 },
    clientName: { fontSize: 16, fontFamily: "Inter_500Medium", color: colors.text },
    clientRate: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.textSecondary, marginTop: 2 },
    emptyState: { alignItems: "center", gap: 12, paddingTop: 40 },
    emptyText: { fontSize: 15, fontFamily: "Inter_400Regular", color: colors.textTertiary },
    emptyContainer: { flex: 1 },
  });
