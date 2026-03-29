import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";

import { useTheme } from "@/contexts/ThemeContext";

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Home</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="clients">
        <Icon sf={{ default: "person.2", selected: "person.2.fill" }} />
        <Label>Clients</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="summary">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Summary</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <Icon sf={{ default: "gearshape", selected: "gearshape.fill" }} />
        <Label>Settings</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const { colors, isDark } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.tint,
        tabBarInactiveTintColor: colors.tabIconDefault,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.surface,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarLabelStyle: {
          fontFamily: "Inter_500Medium",
          fontSize: 11,
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : isWeb ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.surface },
              ]}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarActiveTintColor: colors.tabHomeColor,
          tabBarIcon: ({ color, focused }) => {
            const iconColor = focused ? colors.tabHomeColor : color;
            return isIOS ? (
              <SymbolView name="house" tintColor={iconColor} size={24} />
            ) : (
              <Feather name="home" size={22} color={iconColor} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: "Clients",
          tabBarActiveTintColor: colors.tabClientsColor,
          tabBarIcon: ({ color, focused }) => {
            const iconColor = focused ? colors.tabClientsColor : color;
            return isIOS ? (
              <SymbolView name="person.2" tintColor={iconColor} size={24} />
            ) : (
              <Feather name="users" size={22} color={iconColor} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="summary"
        options={{
          title: "Summary",
          tabBarActiveTintColor: colors.tabSummaryColor,
          tabBarIcon: ({ color, focused }) => {
            const iconColor = focused ? colors.tabSummaryColor : color;
            return isIOS ? (
              <SymbolView name="chart.bar" tintColor={iconColor} size={24} />
            ) : (
              <Feather name="bar-chart-2" size={22} color={iconColor} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarActiveTintColor: colors.tabSettingsColor,
          tabBarIcon: ({ color, focused }) => {
            const iconColor = focused ? colors.tabSettingsColor : color;
            return isIOS ? (
              <SymbolView name="gearshape" tintColor={iconColor} size={24} />
            ) : (
              <Feather name="settings" size={22} color={iconColor} />
            );
          },
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
