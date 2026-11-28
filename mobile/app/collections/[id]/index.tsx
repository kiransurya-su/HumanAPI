import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Button,
  Dialog,
  FAB,
  IconButton,
  Modal,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import {
  useCollectionDetail,
  useCollectionRecords,
  useDeleteCollection,
  useDeleteRecord,
  useImportRecords,
} from '@/hooks/useCollections';
import { MobileApiError, recordsApi } from '@/services/api-client';
import { cardShadow, palette } from '@/theme/theme';
import type { CollectionFieldDefinition, DataRecordItem } from '@/types/api';

function buildImportSample(fields: CollectionFieldDefinition[]): string {
  const sampleObj: Record<string, unknown> = {};
  for (const field of fields) {
    switch (field.type) {
      case 'string':
        sampleObj[field.key] = `Sample ${field.key}`;
        break;
      case 'number':
        sampleObj[field.key] = 42;
        break;
      case 'boolean':
        sampleObj[field.key] = true;
        break;
      case 'date':
        sampleObj[field.key] = new Date().toISOString().slice(0, 10);
        break;
      case 'json':
        sampleObj[field.key] = { tag: 'example' };
        break;
    }
  }
  return JSON.stringify([sampleObj], null, 2);
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function RecordCard({
  record,
  fields,
  onEdit,
  onDelete,
}: {
  record: DataRecordItem;
  fields: CollectionFieldDefinition[];
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={[styles.recordCard, cardShadow]}>
      <View style={styles.recordHeaderRow}>
        <Text variant="labelSmall" style={styles.recordTimestamp}>
          {new Date(record.createdAt).toLocaleString()}
        </Text>
        <View style={styles.recordActions}>
          <IconButton
            icon="pencil-outline"
            size={18}
            iconColor={palette.violetLight}
            onPress={onEdit}
            accessibilityLabel="Edit record"
          />
          <IconButton
            icon="trash-can-outline"
            size={18}
            iconColor={palette.rose}
            onPress={onDelete}
            accessibilityLabel="Delete record"
          />
        </View>
      </View>

      <View style={styles.recordGrid}>
        {fields.map((field) => (
          <View key={field.key} style={styles.recordRow}>
            <Text variant="labelMedium" style={styles.recordKey}>
              {field.key}
            </Text>
            <Text variant="bodySmall" style={styles.recordValue} numberOfLines={2}>
              {formatCellValue(record.data[field.key])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function CollectionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectionId = typeof id === 'string' ? id : '';

  const [page, setPage] = useState(1);
  const {
    data: collection,
    isLoading: loadingCollection,
    refetch: refetchCollection,
  } = useCollectionDetail(collectionId);
  const {
    data: recordsPage,
    isLoading: loadingRecords,
    isRefetching,
    refetch: refetchRecords,
  } = useCollectionRecords(collectionId, page, 20);

  const deleteCollectionMutation = useDeleteCollection();
  const deleteRecordMutation = useDeleteRecord(collectionId);
  const importMutation = useImportRecords(collectionId);

  const [confirmDeleteCollection, setConfirmDeleteCollection] = useState(false);
  const [recordIdPendingDelete, setRecordIdPendingDelete] = useState<string | null>(null);

  const [importVisible, setImportVisible] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const [exportVisible, setExportVisible] = useState(false);
  const [exportJsonText, setExportJsonText] = useState('');
  const [exportLoading, setExportLoading] = useState(false);

  const sampleJson = useMemo(
    () => (collection ? buildImportSample(collection.fields) : '[]'),
    [collection],
  );

  const openImportModal = () => {
    setImportError(null);
    setImportJsonText(sampleJson);
    setImportVisible(true);
  };

  const handleRunImport = async () => {
    setImportError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(importJsonText);
    } catch {
      setImportError('Invalid JSON syntax. Provide a JSON array of record objects.');
      return;
    }

    const candidateArray = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { records?: unknown }).records)
        ? (parsed as { records: unknown[] }).records
        : null;

    if (!candidateArray) {
      setImportError('Expected a JSON array `[ { ... } ]` or `{ "records": [ ... ] }`.');
      return;
    }

    try {
      await importMutation.mutateAsync(candidateArray as Array<Record<string, unknown>>);
      setImportVisible(false);
    } catch (err) {
      if (err instanceof MobileApiError) {
        const detailLine = err.details?.[0]
          ? ` (${err.details[0].path}: ${err.details[0].message})`
          : '';
        setImportError(`${err.message}${detailLine}`);
      } else {
        setImportError('Bulk import failed.');
      }
    }
  };

  const handleOpenExport = async () => {
    setExportLoading(true);
    setExportVisible(true);
    try {
      const bundle = await recordsApi.exportJson(collectionId);
      setExportJsonText(JSON.stringify(bundle, null, 2));
    } catch (err) {
      setExportJsonText(
        err instanceof Error ? `Export error: ${err.message}` : 'Export failed.',
      );
    } finally {
      setExportLoading(false);
    }
  };

  const handleShareExport = async () => {
    if (!exportJsonText) {
      return;
    }
    await Share.share({
      title: `${collection?.name ?? 'collection'}-export.json`,
      message: exportJsonText,
    });
  };

  const handleDeleteCollection = async () => {
    try {
      await deleteCollectionMutation.mutateAsync(collectionId);
      setConfirmDeleteCollection(false);
      router.back();
    } catch {
      setConfirmDeleteCollection(false);
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!recordIdPendingDelete) {
      return;
    }
    try {
      await deleteRecordMutation.mutateAsync(recordIdPendingDelete);
    } finally {
      setRecordIdPendingDelete(null);
    }
  };

  if (loadingCollection || !collection) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <ActivityIndicator animating color={palette.violetPrimary} />
      </SafeAreaView>
    );
  }

  const records = recordsPage?.data ?? [];
  const meta = recordsPage?.meta;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          iconColor={palette.textPrimary}
          onPress={() => router.back()}
          accessibilityLabel="Back to collections"
        />
        <View style={styles.topTitleCol}>
          <Text variant="titleLarge" style={styles.topTitle} numberOfLines={1}>
            {collection.name}
          </Text>
          {collection.description ? (
            <Text variant="bodySmall" style={styles.topSubtitle} numberOfLines={1}>
              {collection.description}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon="cog-outline"
          iconColor={palette.violetLight}
          onPress={() => router.push(`/collections/editor?id=${collection.id}`)}
          accessibilityLabel="Edit collection schema"
        />
        <IconButton
          icon="delete-outline"
          iconColor={palette.rose}
          onPress={() => setConfirmDeleteCollection(true)}
          accessibilityLabel="Delete collection"
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchCollection();
              void refetchRecords();
            }}
            tintColor={palette.violetPrimary}
            colors={[palette.violetPrimary]}
            progressBackgroundColor={palette.bgSurface}
          />
        }
      >
        <FadeInView style={[styles.schemaBanner, cardShadow]}>
          <View style={styles.schemaBannerHeader}>
            <Text variant="labelLarge" style={styles.schemaBannerTitle}>
              SCHEMA ({collection.fields.length} FIELDS)
            </Text>
            <View style={styles.ioButtonsRow}>
              <Button
                mode="outlined"
                compact
                icon="import"
                onPress={openImportModal}
                style={styles.ioButton}
              >
                Import JSON
              </Button>
              <Button
                mode="outlined"
                compact
                icon="export"
                onPress={() => void handleOpenExport()}
                style={styles.ioButton}
              >
                Export JSON
              </Button>
            </View>
          </View>

          <View style={styles.schemaPillsWrap}>
            {collection.fields.map((f) => (
              <View key={f.key} style={styles.schemaPill}>
                <Text variant="labelSmall" style={styles.schemaPillKey}>
                  {f.key}
                </Text>
                <Text variant="labelSmall" style={styles.schemaPillType}>
                  {' '}
                  · {f.type}
                  {f.required ? ' · req' : ''}
                </Text>
              </View>
            ))}
          </View>
        </FadeInView>

        <View style={styles.recordsSectionHeader}>
          <Text variant="titleMedium" style={styles.recordsTitle}>
            Records ({meta?.total ?? collection.recordsCount})
          </Text>
          {meta && meta.totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <IconButton
                icon="chevron-left"
                size={18}
                disabled={page <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              />
              <Text variant="labelMedium" style={styles.pageLabel}>
                {meta.page} / {meta.totalPages}
              </Text>
              <IconButton
                icon="chevron-right"
                size={18}
                disabled={page >= meta.totalPages}
                onPress={() => setPage((p) => p + 1)}
              />
            </View>
          ) : null}
        </View>

        {loadingRecords ? (
          <View style={styles.loadingRecordsBox}>
            <ActivityIndicator animating color={palette.violetPrimary} />
          </View>
        ) : records.length === 0 ? (
          <View style={[styles.emptyRecordsCard, cardShadow]}>
            <MaterialCommunityIcons
              name="playlist-plus"
              size={32}
              color={palette.violetLight}
            />
            <Text variant="titleSmall" style={styles.emptyRecordsTitle}>
              No records in {collection.name}
            </Text>
            <Text variant="bodySmall" style={styles.emptyRecordsSub}>
              Add a record manually or bulk import a JSON array validated against your
              schema.
            </Text>
          </View>
        ) : (
          <View style={styles.recordsList}>
            {records.map((rec) => (
              <RecordCard
                key={rec.id}
                record={rec}
                fields={collection.fields}
                onEdit={() =>
                  router.push(
                    `/collections/${collection.id}/record-editor?recordId=${rec.id}`,
                  )
                }
                onDelete={() => setRecordIdPendingDelete(rec.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <FAB
        icon="plus"
        label="Add Record"
        onPress={() => router.push(`/collections/${collection.id}/record-editor`)}
        style={styles.fab}
        color="#FFFFFF"
        accessibilityLabel="Add new record"
      />

      <Portal>
        <Dialog
          visible={confirmDeleteCollection}
          onDismiss={() => setConfirmDeleteCollection(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Delete Collection?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogBody}>
              Deleting {collection.name} permanently deletes all its records and custom
              endpoints.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDeleteCollection(false)}>Cancel</Button>
            <Button
              textColor={palette.rose}
              loading={deleteCollectionMutation.isPending}
              onPress={() => void handleDeleteCollection()}
            >
              Delete
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={Boolean(recordIdPendingDelete)}
          onDismiss={() => setRecordIdPendingDelete(null)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Delete Record?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogBody}>
              This record will be permanently removed from {collection.name}.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRecordIdPendingDelete(null)}>Cancel</Button>
            <Button
              textColor={palette.rose}
              loading={deleteRecordMutation.isPending}
              onPress={() => void handleConfirmDeleteRecord()}
            >
              Delete
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Modal
          visible={importVisible}
          onDismiss={() => setImportVisible(false)}
          contentContainerStyle={styles.modalCard}
        >
          <Text variant="titleMedium" style={styles.dialogTitle}>
            Import JSON Records
          </Text>
          <Text variant="bodySmall" style={styles.modalHint}>
            Paste a JSON array of objects matching {collection.name}&apos;s schema:
          </Text>
          {importError ? (
            <Text variant="bodySmall" style={styles.importErrorText}>
              {importError}
            </Text>
          ) : null}
          <TextInput
            mode="outlined"
            multiline
            numberOfLines={8}
            value={importJsonText}
            onChangeText={setImportJsonText}
            style={styles.codeInput}
            outlineStyle={styles.codeOutline}
          />
          <View style={styles.modalActions}>
            <Button onPress={() => setImportVisible(false)}>Cancel</Button>
            <Button
              mode="contained"
              loading={importMutation.isPending}
              onPress={() => void handleRunImport()}
            >
              Validate & Import
            </Button>
          </View>
        </Modal>

        <Modal
          visible={exportVisible}
          onDismiss={() => setExportVisible(false)}
          contentContainerStyle={styles.modalCard}
        >
          <Text variant="titleMedium" style={styles.dialogTitle}>
            Export Collection JSON
          </Text>
          {exportLoading ? (
            <ActivityIndicator
              animating
              color={palette.violetPrimary}
              style={styles.modalSpinner}
            />
          ) : (
            <ScrollView style={styles.exportScroll}>
              <Text selectable style={styles.exportCodeText}>
                {exportJsonText}
              </Text>
            </ScrollView>
          )}
          <View style={styles.modalActions}>
            <Button onPress={() => setExportVisible(false)}>Close</Button>
            <Button
              mode="contained"
              icon="share-variant"
              disabled={exportLoading}
              onPress={() => void handleShareExport()}
            >
              Share / Save JSON
            </Button>
          </View>
        </Modal>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  centeredScreen: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  topTitleCol: {
    flex: 1,
  },
  topTitle: {
    color: palette.textPrimary,
    fontWeight: '800',
  },
  topSubtitle: {
    color: palette.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 100,
  },
  schemaBanner: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 16,
    gap: 12,
  },
  schemaBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  schemaBannerTitle: {
    color: palette.violetLight,
    letterSpacing: 0.8,
    fontWeight: '700',
  },
  ioButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ioButton: {
    borderColor: palette.borderSubtle,
    borderRadius: 10,
  },
  schemaPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  schemaPill: {
    flexDirection: 'row',
    backgroundColor: palette.bgElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  schemaPillKey: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  schemaPillType: {
    color: palette.cyanAccent,
  },
  recordsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 10,
  },
  recordsTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pageLabel: {
    color: palette.textSecondary,
  },
  loadingRecordsBox: {
    paddingVertical: 36,
    alignItems: 'center',
  },
  emptyRecordsCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  emptyRecordsTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  emptyRecordsSub: {
    color: palette.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  recordsList: {
    gap: 12,
  },
  recordCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
  },
  recordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.borderSubtle,
    marginBottom: 10,
  },
  recordTimestamp: {
    color: palette.textMuted,
  },
  recordActions: {
    flexDirection: 'row',
  },
  recordGrid: {
    gap: 6,
  },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  recordKey: {
    color: palette.textSecondary,
    minWidth: 90,
  },
  recordValue: {
    color: palette.textPrimary,
    flex: 1,
    textAlign: 'right',
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    backgroundColor: palette.violetPrimary,
    borderRadius: 16,
  },
  dialog: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
  },
  dialogTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  dialogBody: {
    color: palette.textSecondary,
  },
  modalCard: {
    backgroundColor: palette.bgSurface,
    marginHorizontal: 18,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    gap: 12,
    maxHeight: '82%',
  },
  modalHint: {
    color: palette.textSecondary,
  },
  importErrorText: {
    color: palette.rose,
  },
  codeInput: {
    backgroundColor: palette.bgCanvas,
    fontFamily: 'monospace',
    fontSize: 12,
    maxHeight: 220,
  },
  codeOutline: {
    borderRadius: 12,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  modalSpinner: {
    marginVertical: 24,
  },
  exportScroll: {
    backgroundColor: palette.bgCanvas,
    borderRadius: 12,
    padding: 12,
    maxHeight: 260,
  },
  exportCodeText: {
    color: palette.cyanAccent,
    fontFamily: 'monospace',
    fontSize: 12,
  },
});
