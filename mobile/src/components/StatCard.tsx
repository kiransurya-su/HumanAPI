import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { cardShadow, palette } from '@/theme/theme';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  accentColor: string;
  accentBg: string;
  onPress?: () => void;
}

export function StatCard({
  label,
  value,
  icon,
  accentColor,
  accentBg,
  onPress,
}: StatCardProps) {
  return (
    <TouchableRipple
      onPress={onPress}
      disabled={!onPress}
      borderless
      rippleColor="rgba(139, 92, 246, 0.16)"
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.card, cardShadow]}
    >
      <View style={styles.inner}>
        <View style={[styles.iconBadge, { backgroundColor: accentBg }]}>
          <MaterialCommunityIcons name={icon} size={22} color={accentColor} />
        </View>
        <Text variant="headlineMedium" style={styles.value}>
          {value}
        </Text>
        <Text variant="labelMedium" style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  inner: {
    padding: 16,
    gap: 8,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  value: {
    color: palette.textPrimary,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  label: {
    color: palette.textSecondary,
    letterSpacing: 0.2,
  },
});
