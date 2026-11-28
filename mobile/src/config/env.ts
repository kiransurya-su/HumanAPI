import { Platform } from 'react-native';

const defaultLocalApiUrl =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

const rawApiUrl = process.env['EXPO_PUBLIC_API_URL']?.trim() || defaultLocalApiUrl;

export const MOBILE_ENV = {
  API_URL: rawApiUrl.replace(/\/+$/, ''),
} as const;
