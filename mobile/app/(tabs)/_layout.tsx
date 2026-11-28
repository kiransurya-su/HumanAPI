import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform } from 'react-native';
import { palette } from '@/theme/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.violetLight,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.bgTabBar,
          borderTopColor: palette.borderSubtle,
          borderTopWidth: 1,
          height: Platform.OS === 'android' ? 64 : 84,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'android' ? 10 : 24,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarAccessibilityLabel: 'Dashboard tab',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="view-dashboard-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="collections"
        options={{
          title: 'Collections',
          tabBarAccessibilityLabel: 'Collections tab',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="database-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="endpoints"
        options={{
          title: 'Endpoints',
          tabBarAccessibilityLabel: 'Endpoints tab',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="api" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="playground"
        options={{
          title: 'Playground',
          tabBarAccessibilityLabel: 'API Playground tab',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="console" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Settings',
          tabBarAccessibilityLabel: 'Profile and Settings tab',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="account-cog-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
