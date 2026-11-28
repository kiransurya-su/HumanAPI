import { Platform, type ViewStyle } from 'react-native';
import { MD3DarkTheme, type MD3Theme } from 'react-native-paper';

export const palette = {
  bgCanvas: '#070B19',
  bgTabBar: '#0B1124',
  bgSurface: '#0F1629',
  bgElevated: '#162038',
  borderSubtle: '#1E2B4A',
  borderFocus: '#8B5CF6',
  violetPrimary: '#8B5CF6',
  violetLight: '#A78BFA',
  violetContainer: '#2E1B69',
  cyanAccent: '#22D3EE',
  cyanContainer: '#0E3A47',
  emerald: '#10B981',
  emeraldContainer: '#0A3628',
  amber: '#F59E0B',
  amberContainer: '#3B2808',
  rose: '#EF4444',
  roseContainer: '#3F151B',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
} as const;

export const humanApiTheme: MD3Theme = {
  ...MD3DarkTheme,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors,
    primary: palette.violetPrimary,
    onPrimary: '#FFFFFF',
    primaryContainer: palette.violetContainer,
    onPrimaryContainer: '#EDE9FE',
    secondary: palette.cyanAccent,
    onSecondary: '#042F2E',
    secondaryContainer: palette.cyanContainer,
    onSecondaryContainer: '#CFFAFE',
    background: palette.bgCanvas,
    onBackground: palette.textPrimary,
    surface: palette.bgSurface,
    onSurface: palette.textPrimary,
    surfaceVariant: palette.bgElevated,
    onSurfaceVariant: palette.textSecondary,
    outline: palette.borderSubtle,
    error: palette.rose,
    errorContainer: palette.roseContainer,
    onError: '#FFFFFF',
    onErrorContainer: '#FECDD3',
  },
};

export const cardShadow: ViewStyle = Platform.select({
  android: {
    elevation: 4,
  },
  ios: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
  },
  default: {},
}) as ViewStyle;
