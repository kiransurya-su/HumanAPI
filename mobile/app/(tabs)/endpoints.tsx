import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { cardShadow, palette } from '@/theme/theme';

export default function EndpointsShellScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <Text variant="headlineSmall" style={styles.heading}>
          API Builder & Tokens
        </Text>
        <Text variant="bodyMedium" style={styles.subheading}>
          Expose selected fields at /v1/data/:slug with scoped tokens
        </Text>

        <FadeInView delay={60} style={[styles.card, cardShadow]}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="api" size={30} color={palette.cyanAccent} />
          </View>
          <Text variant="titleMedium" style={styles.cardTitle}>
            Ready for Phase 3 & 4 Builder
          </Text>
          <Text variant="bodySmall" style={styles.cardBody}>
            Configure field projection, whitelisted filter operators (eq, neq, gt, gte,
            lt, lte, contains), sort rules, and SHA-256 hashed hapi_ tokens.
          </Text>
        </FadeInView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  heading: {
    color: palette.textPrimary,
    fontWeight: '800',
  },
  subheading: {
    color: palette.textSecondary,
    marginTop: 4,
    marginBottom: 24,
  },
  card: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 24,
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: palette.cyanContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  cardBody: {
    color: palette.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});
