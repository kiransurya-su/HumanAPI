import { Stack } from 'expo-router';
import React from 'react';
import { palette } from '@/theme/theme';

export default function CollectionsStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bgCanvas },
        animation: 'slide_from_right',
      }}
    />
  );
}
