import { Stack } from 'expo-router';
import React from 'react';

export default function EndpointsStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade_from_bottom',
      }}
    />
  );
}
