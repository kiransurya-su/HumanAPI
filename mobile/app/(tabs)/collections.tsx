import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  FAB,
  Searchbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { useCollectionsList } from '@/hooks/useCollections';
import { cardShadow, palette } from '@/theme/theme';
import type { CollectionItem } from '@/types/api';

function CollectionCard({
  item,
  onPress,
}: {
  item: CollectionItem;
  onPress: () => void;
}) {
  return (
    <TouchableRipple
      onPress={onPress}
      borderless
      rippleColor="rgba(139, 92, 246, 0.16)"
      style={[styles.card, cardShadow]}
      accessibilityRole="button"
      accessibilityLabel={`Open collection ${item.name}, ${item.recordsCount} records`}
    >
      <View style={styles.cardInner}>
        <View style={styles.cardTopRow}>
          <View style={styles.iconBox}>
            <MaterialCommunityIcons
              name="database-outline"
              size={22}
              color={palette.violetLight}
            />
          </View>
          <View style={styles.titleCol}>
            <Text variant="titleMedium" style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            {item.description ? (
              <Text variant="bodySmall" style={styles.cardDesc} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={palette.textMuted}
          />
        </View>

        <View style={styles.fieldsPreviewRow}>
          {item.fields.slice(0, 4).map((field) => (
            <View key={field.key} style={styles.fieldChip}>
              <Text variant="labelSmall" style={styles.fieldChipKey}>
                {field.key}
              </Text>
              <Text variant="labelSmall" style={styles.fieldChipType}>
                :{field.type}
                {field.required ? '*' : ''}
              </Text>
            </View>
          ))}
          {item.fields.length > 4 ? (
            <View style={styles.fieldChip}>
              <Text variant="labelSmall" style={styles.fieldChipType}>
                +{item.fields.length - 4} more
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.statsFooter}>
          <View style={styles.statBadge}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={14}
              color={palette.cyanAccent}
            />
            <Text variant="labelSmall" style={styles.statText}>
              {item.recordsCount} {item.recordsCount === 1 ? 'record' : 'records'}
            </Text>
          </View>
          <View style={styles.statBadge}>
            <MaterialCommunityIcons name="api" size={14} color={palette.emerald} />
            <Text variant="labelSmall" style={styles.statText}>
              {item.endpointsCount} {item.endpointsCount === 1 ? 'endpoint' : 'endpoints'}
            </Text>
          </View>
        </View>
      </View>
    </TouchableRipple>
  );
}

export default function CollectionsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { data, isLoading, isRefetching, isError, error, refetch } = useCollectionsList();

  const filtered = useMemo(() => {
    if (!data) {
      return [];
    }
    const q = search.trim().toLowerCase();
    if (!q) {
      return data;
    }
    return data.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description?.toLowerCase().includes(q) ?? false),
    );
  }, [data, search]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBlock}>
        <Text variant="headlineSmall" style={styles.heading}>
          Collections
        </Text>
        <Text variant="bodyMedium" style={styles.subheading}>
          Structured JSONB schemas & validated personal records
        </Text>

        <Searchbar
          placeholder="Search collections..."
          value={search}
          onChangeText={setSearch}
          style={styles.searchBar}
          inputStyle={styles.searchInput}
          iconColor={palette.textSecondary}
          placeholderTextColor={palette.textMuted}
        />
      </View>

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
        {isLoading ? (
          <View style={styles.centeredBox}>
            <ActivityIndicator animating color={palette.violetPrimary} />
            <Text variant="bodySmall" style={styles.mutedText}>
              Loading collections...
            </Text>
          </View>
        ) : isError ? (
          <View style={[styles.emptyCard, cardShadow]}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={28}
              color={palette.amber}
            />
            <Text variant="titleSmall" style={styles.emptyTitle}>
              Could not load collections
            </Text>
            <Text variant="bodySmall" style={styles.mutedText}>
              {error instanceof Error ? error.message : 'Check backend connection'}
            </Text>
            <Button mode="outlined" onPress={() => void refetch()} style={styles.ctaButton}>
              Retry
            </Button>
          </View>
        ) : filtered.length === 0 ? (
          <FadeInView style={[styles.emptyCard, cardShadow]}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name="database-plus-outline"
                size={30}
                color={palette.violetLight}
              />
            </View>
            <Text variant="titleMedium" style={styles.emptyTitle}>
              {search ? 'No matching collections' : 'Create your first collection'}
            </Text>
            <Text variant="bodySmall" style={styles.mutedText}>
              {search
                ? 'Try a different search query.'
                : 'Define typed fields (string, number, boolean, date, json) and start storing validated records.'}
            </Text>
            {!search ? (
              <Button
                mode="contained"
                icon="plus"
                onPress={() => router.push('/collections/editor')}
                style={styles.ctaButton}
              >
                New Collection
              </Button>
            ) : null}
          </FadeInView>
        ) : (
          <View style={styles.listGap}>
            {filtered.map((item, idx) => (
              <FadeInView key={item.id} delay={Math.min(idx * 45, 180)}>
                <CollectionCard
                  item={item}
                  onPress={() => router.push(`/collections/${item.id}`)}
                />
              </FadeInView>
            ))}
          </View>
        )}
      </ScrollView>

      <FAB
        icon="plus"
        label="New Collection"
        onPress={() => router.push('/collections/editor')}
        style={styles.fab}
        color="#FFFFFF"
        accessibilityLabel="Create new collection"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  heading: {
    color: palette.textPrimary,
    fontWeight: '800',
  },
  subheading: {
    color: palette.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  searchBar: {
    backgroundColor: palette.bgSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    height: 46,
  },
  searchInput: {
    minHeight: 0,
    color: palette.textPrimary,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 100,
  },
  listGap: {
    gap: 12,
  },
  card: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  cardInner: {
    padding: 16,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: palette.violetContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
  },
  cardTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  cardDesc: {
    color: palette.textSecondary,
    marginTop: 2,
  },
  fieldsPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  fieldChip: {
    flexDirection: 'row',
    backgroundColor: palette.bgElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  fieldChipKey: {
    color: palette.textPrimary,
    fontWeight: '600',
  },
  fieldChipType: {
    color: palette.violetLight,
  },
  statsFooter: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.borderSubtle,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statText: {
    color: palette.textSecondary,
    fontWeight: '600',
  },
  centeredBox: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  emptyCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 26,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: palette.violetContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  mutedText: {
    color: palette.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  ctaButton: {
    marginTop: 12,
    borderRadius: 12,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    backgroundColor: palette.violetPrimary,
    borderRadius: 16,
  },
});
