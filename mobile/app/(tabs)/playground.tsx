import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { cardShadow, palette } from '@/theme/theme';

export default function PlaygroundShellScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <Text variant="headlineSmall" style={styles.heading}>
          Testing Playground
        </Text>
        <Text variant="bodyMedium" style={styles.subheading}>
          Execute live GET /v1/data/:slug calls and inspect latency
        </Text>

        <FadeInView delay={60} style={[styles.card, cardShadow]}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="console" size={30} color={palette.emerald} />
          </View>
          <Text variant="titleMedium" style={styles.cardTitle}>
            Ready for Phase 5 Playground & Analytics
          </Text>
          <Text variant="bodySmall" style={styles.cardBody}>
            Test endpoints with Bearer hapi_ tokens, inspect HTTP status, latency, JSON
            payloads, and copy ready-to-run cURL snippets.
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
    backgroundColor: palette.emeraldContainer,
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
