import { Stack } from 'expo-router';
import React from 'react';
import { palette } from '@/theme/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bgCanvas },
        animation: 'fade_from_bottom',
      }}
    />
  );
}
