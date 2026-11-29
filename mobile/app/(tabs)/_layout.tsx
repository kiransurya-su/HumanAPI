import { Tabs } from 'expo-router';
import {
  Braces,
  Database,
  LayoutDashboard,
  Settings,
  Terminal,
} from 'lucide-react-native';
import React from 'react';
import { Platform } from 'react-native';
import { Box } from '@/components/ui/box';
import { Icon } from '@/components/ui/icon';

function NavTabIcon({
  icon,
  focused,
}: {
  readonly icon: React.ElementType;
  readonly focused: boolean;
}) {
  return (
    <Box
      className={
        focused
          ? 'h-8 w-12 rounded-full bg-primary/20 border border-primary/50 items-center justify-center'
          : 'h-8 w-12 rounded-full items-center justify-center'
      }
    >
      <Icon
        as={icon}
        size="md"
        className={focused ? 'text-primary' : 'text-muted-foreground'}
      />
    </Box>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#F8FAFC',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#090E1F',
          borderTopColor: '#1E2B4D',
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 76,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 12,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarAccessibilityLabel: 'Dashboard tab',
          tabBarIcon: ({ focused }) => (
            <NavTabIcon icon={LayoutDashboard} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="collections"
        options={{
          title: 'Collections',
          tabBarAccessibilityLabel: 'Collections tab',
          tabBarIcon: ({ focused }) => (
            <NavTabIcon icon={Database} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="endpoints"
        options={{
          title: 'Endpoints',
          tabBarAccessibilityLabel: 'Endpoints tab',
          tabBarIcon: ({ focused }) => (
            <NavTabIcon icon={Braces} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="playground"
        options={{
          title: 'Playground',
          tabBarAccessibilityLabel: 'API Playground tab',
          tabBarIcon: ({ focused }) => (
            <NavTabIcon icon={Terminal} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Settings',
          tabBarAccessibilityLabel: 'Profile and Settings tab',
          tabBarIcon: ({ focused }) => (
            <NavTabIcon icon={Settings} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
