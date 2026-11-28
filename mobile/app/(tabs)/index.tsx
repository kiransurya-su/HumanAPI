import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Chip, Text, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { StatCard } from '@/components/StatCard';
import { useDashboardSummary } from '@/hooks/useDashboardSummary';
import { useAuthStore } from '@/store/auth.store';
import { cardShadow, palette } from '@/theme/theme';
import type { RecentActivityItem } from '@/types/api';

function ActivityRow({ item }: { item: RecentActivityItem }) {
  const isSuccess = item.status !== null && item.status >= 200 && item.status < 300;
  const badgeBg =
    item.status === null
      ? palette.violetContainer
      : isSuccess
        ? palette.emeraldContainer
        : palette.roseContainer;
  const badgeText =
    item.status === null
      ? palette.violetLight
      : isSuccess
        ? palette.emerald
        : palette.rose;

  return (
    <View style={styles.activityRow}>
      <View style={[styles.statusPill, { backgroundColor: badgeBg }]}>
        <Text variant="labelSmall" style={[styles.statusPillText, { color: badgeText }]}>
          {item.status ?? item.type.toUpperCase()}
        </Text>
      </View>
      <View style={styles.activityBody}>
        <Text variant="bodyMedium" style={styles.activityTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text variant="bodySmall" style={styles.activitySubtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
      <View style={styles.activityMeta}>
        {item.latencyMs !== null ? (
          <Text variant="labelSmall" style={styles.latencyText}>
            {item.latencyMs}ms
          </Text>
        ) : null}
        <Text variant="labelSmall" style={styles.timestampText}>
          {new Date(item.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isRefetching, isError, error, refetch } = useDashboardSummary(30);

  const firstName =
    user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Builder';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={palette.violetPrimary}
            colors={[palette.violetPrimary]}
            progressBackgroundColor={palette.bgSurface}
          />
        }
      >
        <FadeInView style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <Text variant="labelMedium" style={styles.eyebrow}>
              PERSONAL DATA PLATFORM
            </Text>
            <Text variant="headlineSmall" style={styles.greeting}>
              Hello, {firstName}
            </Text>
          </View>
          <Chip
            compact
            icon="shield-check"
            style={styles.planeChip}
            textStyle={styles.planeChipText}
          >
            JWT Plane A
          </Chip>
        </FadeInView>

        {isError ? (
          <FadeInView style={[styles.errorCard, cardShadow]}>
            <View style={styles.errorHeader}>
              <MaterialCommunityIcons
                name="cloud-alert"
                size={20}
                color={palette.amber}
              />
              <Text variant="titleSmall" style={styles.errorTitle}>
                Unable to sync live metrics
              </Text>
            </View>
            <Text variant="bodySmall" style={styles.errorSubtitle}>
              {error instanceof Error
                ? error.message
                : 'Check that the HumanAPI backend is running.'}
            </Text>
            <Button
              mode="outlined"
              compact
              onPress={() => void refetch()}
              style={styles.retryButton}
            >
              Retry Connection
            </Button>
          </FadeInView>
        ) : null}

        <FadeInView delay={60} style={styles.metricsGrid}>
          <View style={styles.metricsRow}>
            <StatCard
              label="Collections"
              value={isLoading ? '—' : (data?.collectionsCount ?? 0)}
              icon="database-outline"
              accentColor={palette.violetLight}
              accentBg={palette.violetContainer}
              onPress={() => router.push('/(tabs)/collections')}
            />
            <StatCard
              label="Total Records"
              value={isLoading ? '—' : (data?.recordsCount ?? 0)}
              icon="file-document-multiple-outline"
              accentColor={palette.cyanAccent}
              accentBg={palette.cyanContainer}
              onPress={() => router.push('/(tabs)/collections')}
            />
          </View>
          <View style={styles.metricsRow}>
            <StatCard
              label="Active Endpoints"
              value={isLoading ? '—' : (data?.activeEndpointsCount ?? 0)}
              icon="api"
              accentColor={palette.emerald}
              accentBg={palette.emeraldContainer}
              onPress={() => router.push('/(tabs)/endpoints')}
            />
            <StatCard
              label={`Requests (${data?.windowDays ?? 30}d)`}
              value={isLoading ? '—' : (data?.totalRequestsCount ?? 0)}
              icon="chart-timeline-variant"
              accentColor={palette.amber}
              accentBg={palette.amberContainer}
              onPress={() => router.push('/(tabs)/playground')}
            />
          </View>
        </FadeInView>

        <FadeInView delay={120} style={styles.sectionBlock}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Quick Actions
          </Text>
          <View style={styles.actionsRow}>
            <TouchableRipple
              onPress={() => router.push('/(tabs)/collections')}
              borderless
              style={[styles.actionCard, cardShadow]}
              accessibilityRole="button"
              accessibilityLabel="Create or view collections"
            >
              <View style={styles.actionInner}>
                <MaterialCommunityIcons
                  name="plus-box-outline"
                  size={22}
                  color={palette.violetLight}
                />
                <Text variant="labelLarge" style={styles.actionLabel}>
                  New Collection
                </Text>
              </View>
            </TouchableRipple>

            <TouchableRipple
              onPress={() => router.push('/(tabs)/endpoints')}
              borderless
              style={[styles.actionCard, cardShadow]}
              accessibilityRole="button"
              accessibilityLabel="Configure a custom API endpoint"
            >
              <View style={styles.actionInner}>
                <MaterialCommunityIcons
                  name="tune-variant"
                  size={22}
                  color={palette.cyanAccent}
                />
                <Text variant="labelLarge" style={styles.actionLabel}>
                  API Builder
                </Text>
              </View>
            </TouchableRipple>

            <TouchableRipple
              onPress={() => router.push('/(tabs)/playground')}
              borderless
              style={[styles.actionCard, cardShadow]}
              accessibilityRole="button"
              accessibilityLabel="Open API Testing Playground"
            >
              <View style={styles.actionInner}>
                <MaterialCommunityIcons
                  name="play-circle-outline"
                  size={22}
                  color={palette.emerald}
                />
                <Text variant="labelLarge" style={styles.actionLabel}>
                  Playground
                </Text>
              </View>
            </TouchableRipple>
          </View>
        </FadeInView>

        <FadeInView delay={180} style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Recent Activity
            </Text>
            <Text variant="labelSmall" style={styles.sectionHint}>
              Scoped read-only traffic
            </Text>
          </View>

          <View style={[styles.activityCard, cardShadow]}>
            {isLoading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator animating color={palette.violetPrimary} />
                <Text variant="bodySmall" style={styles.emptySubtitle}>
                  Loading activity stream...
                </Text>
              </View>
            ) : data?.recentActivity && data.recentActivity.length > 0 ? (
              data.recentActivity.map((item) => <ActivityRow key={item.id} item={item} />)
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons
                    name="radar"
                    size={28}
                    color={palette.violetLight}
                  />
                </View>
                <Text variant="titleSmall" style={styles.emptyTitle}>
                  No API traffic recorded yet
                </Text>
                <Text variant="bodySmall" style={styles.emptySubtitle}>
                  Define a collection, expose selected fields as an endpoint, and issue a
                  scoped hapi_ token to stream live request logs here.
                </Text>
              </View>
            )}
          </View>
        </FadeInView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    color: palette.violetLight,
    letterSpacing: 1.1,
    fontWeight: '700',
  },
  greeting: {
    color: palette.textPrimary,
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: -0.4,
  },
  planeChip: {
    backgroundColor: palette.bgElevated,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  planeChipText: {
    color: palette.cyanAccent,
    fontSize: 11,
    fontWeight: '700',
  },
  errorCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.amber,
    padding: 16,
    marginBottom: 18,
    gap: 8,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  errorSubtitle: {
    color: palette.textSecondary,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 4,
    borderColor: palette.amber,
  },
  metricsGrid: {
    gap: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  sectionBlock: {
    marginTop: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
    marginBottom: 12,
  },
  sectionHint: {
    color: palette.textMuted,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    backgroundColor: palette.bgSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  actionInner: {
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 8,
  },
  actionLabel: {
    color: palette.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  activityCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 18,
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: palette.violetContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: palette.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.borderSubtle,
    gap: 12,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 46,
    alignItems: 'center',
  },
  statusPillText: {
    fontWeight: '700',
  },
  activityBody: {
    flex: 1,
  },
  activityTitle: {
    color: palette.textPrimary,
    fontWeight: '600',
  },
  activitySubtitle: {
    color: palette.textSecondary,
    marginTop: 2,
  },
  activityMeta: {
    alignItems: 'flex-end',
  },
  latencyText: {
    color: palette.cyanAccent,
    fontWeight: '600',
  },
  timestampText: {
    color: palette.textMuted,
    marginTop: 2,
  },
});
