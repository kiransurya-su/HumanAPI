import { Platform } from 'react-native';

const defaultLocalApiUrl =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

function resolvePlatformApiUrl(): string {
  const configured = process.env['EXPO_PUBLIC_API_URL']?.trim();
  if (!configured) {
    return defaultLocalApiUrl;
  }

  // Automatically adapt Android emulator loopback <-> host localhost across Web/iOS/Android dev
  if (Platform.OS !== 'android' && configured.includes('://10.0.2.2')) {
    return configured.replace('://10.0.2.2', '://localhost');
  }
  if (Platform.OS === 'android' && configured.includes('://localhost')) {
    return configured.replace('://localhost', '://10.0.2.2');
  }

  return configured;
}

export const MOBILE_ENV = {
  API_URL: resolvePlatformApiUrl().replace(/\/+$/, ''),
} as const;
