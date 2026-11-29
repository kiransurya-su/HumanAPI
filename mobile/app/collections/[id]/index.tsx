import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Braces,
  Download,
  FileJson2,
  LayoutList,
  Pencil,
  Settings2,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Share } from 'react-native';
import { FieldTypeBadge } from '@/components/FieldTypeBadge';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import {
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
} from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AddIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  Icon,
} from '@/components/ui/icon';
import {
  Modal,
  ModalBackdrop,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/modal';
import { RefreshControl } from '@/components/ui/refresh-control';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import {
  useCollectionDetail,
  useCollectionRecords,
  useDeleteCollection,
  useDeleteRecord,
  useImportRecords,
} from '@/hooks/useCollections';
import { MobileApiError, recordsApi } from '@/services/api-client';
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
    return 'null';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function RecordCard({
  record,
  fields,
  rawJsonMode,
  onEdit,
  onDelete,
}: {
  readonly record: DataRecordItem;
  readonly fields: CollectionFieldDefinition[];
  readonly rawJsonMode: boolean;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <Card className="rounded-2xl bg-card border border-border p-4">
      <VStack space="sm">
        <HStack className="items-center justify-between">
          <HStack space="sm" className="items-center">
            <Badge variant="outline" className="rounded-md border-border bg-background">
              <BadgeText className="text-primary font-mono normal-case">
                {record.id.slice(0, 8)}
              </BadgeText>
            </Badge>
            <Text size="xs" className="text-muted-foreground">
              {new Date(record.createdAt).toLocaleString()}
            </Text>
          </HStack>

          <HStack space="xs">
            <Button
              size="icon"
              variant="ghost"
              onPress={onEdit}
              accessibilityLabel="Edit record"
            >
              <ButtonIcon as={Pencil} className="text-primary" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onPress={onDelete}
              accessibilityLabel="Delete record"
            >
              <ButtonIcon as={Trash2} className="text-destructive" />
            </Button>
          </HStack>
        </HStack>

        <Divider className="bg-border" />

        {rawJsonMode ? (
          <Box className="rounded-xl bg-background border border-border p-3">
            <Text size="xs" className="text-info font-mono">
              {JSON.stringify(record.data, null, 2)}
            </Text>
          </Box>
        ) : (
          <VStack space="xs">
            {fields.map((field) => {
              const val = record.data[field.key];
              const isNull = val === null || val === undefined;
              return (
                <HStack
                  key={field.key}
                  space="md"
                  className="items-center justify-between py-1"
                >
                  <Text size="xs" className="text-muted-foreground font-mono">
                    {field.key}
                  </Text>
                  <Text
                    size="xs"
                    bold={!isNull}
                    italic={isNull}
                    isTruncated
                    className={
                      isNull
                        ? 'text-muted-foreground font-mono flex-1 text-right'
                        : 'text-foreground font-mono flex-1 text-right'
                    }
                  >
                    {formatCellValue(val)}
                  </Text>
                </HStack>
              );
            })}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}

export default function CollectionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectionId = typeof id === 'string' ? id : '';

  const [page, setPage] = useState(1);
  const [rawJsonMode, setRawJsonMode] = useState(false);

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
  const [recordIdPendingDelete, setRecordIdPendingDelete] = useState<string | null>(
    null,
  );

  const [importVisible, setImportVisible] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const [exportVisible, setExportVisible] = useState(false);
  const [exportJsonText, setExportJsonText] = useState('');
  const [exportLoading, setExportLoading] = useState(false);
  const [copiedExport, setCopiedExport] = useState(false);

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
      await importMutation.mutateAsync(
        candidateArray as Array<Record<string, unknown>>,
      );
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
    setCopiedExport(false);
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

  const handleCopyExport = async () => {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard
    ) {
      await navigator.clipboard.writeText(exportJsonText);
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2000);
    } else {
      await Share.share({
        title: `${collection?.name ?? 'collection'}-export.json`,
        message: exportJsonText,
      });
    }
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
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Spinner size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  const records = recordsPage?.data ?? [];
  const meta = recordsPage?.meta;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ResponsiveContainer className="px-5 pt-3 pb-2">
        <HStack space="md" className="items-center justify-between">
          <HStack space="md" className="items-center flex-1 pr-2">
            <Button
              size="icon"
              variant="outline"
              className="rounded-xl"
              onPress={() => router.back()}
              accessibilityLabel="Back to collections"
            >
              <ButtonIcon as={ArrowLeftIcon} />
            </Button>
            <VStack className="flex-1">
              <Text size="xs" bold className="text-primary font-mono">
                COLLECTION VAULT
              </Text>
              <Heading size="xl" bold isTruncated className="text-foreground">
                {collection.name}
              </Heading>
            </VStack>
          </HStack>

          <HStack space="xs">
            <Button
              size="icon"
              variant="secondary"
              className="rounded-xl"
              onPress={() => router.push(`/collections/editor?id=${collection.id}`)}
              accessibilityLabel="Edit collection schema"
            >
              <ButtonIcon as={Settings2} />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="rounded-xl border-destructive/40"
              onPress={() => setConfirmDeleteCollection(true)}
              accessibilityLabel="Delete collection"
            >
              <ButtonIcon as={Trash2} className="text-destructive" />
            </Button>
          </HStack>
        </HStack>
      </ResponsiveContainer>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchCollection();
              void refetchRecords();
            }}
          />
        }
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Schema Hero Card */}
            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                {collection.description ? (
                  <Text size="sm" className="text-muted-foreground">
                    {collection.description}
                  </Text>
                ) : null}

                <HStack space="xs" className="flex-wrap">
                  {collection.fields.map((f) => (
                    <FieldTypeBadge key={f.key} field={f} />
                  ))}
                </HStack>

                <Divider className="bg-border" />

                <HStack space="sm" className="flex-wrap">
                  <Button
                    size="default"
                    onPress={() =>
                      router.push(`/collections/${collection.id}/record-editor`)
                    }
                  >
                    <ButtonIcon as={AddIcon} />
                    <ButtonText className="font-bold">Add Record</ButtonText>
                  </Button>
                  <Button
                    size="default"
                    variant="secondary"
                    onPress={openImportModal}
                  >
                    <ButtonIcon as={Upload} />
                    <ButtonText>Import JSON</ButtonText>
                  </Button>
                  <Button
                    size="default"
                    variant="outline"
                    onPress={() => void handleOpenExport()}
                  >
                    <ButtonIcon as={Download} />
                    <ButtonText>Export JSON</ButtonText>
                  </Button>
                  <Button
                    size="default"
                    variant="outline"
                    onPress={() =>
                      router.push(`/endpoints/builder?collectionId=${collection.id}`)
                    }
                  >
                    <ButtonIcon as={Braces} />
                    <ButtonText>Expose API</ButtonText>
                  </Button>
                </HStack>
              </VStack>
            </Card>

            {/* Documents Section Header with Interactive View Switcher */}
            <HStack className="items-center justify-between flex-wrap gap-2">
              <Heading size="md" bold className="text-foreground">
                Documents ({meta?.total ?? collection.recordsCount})
              </Heading>

              <HStack space="xs" className="items-center">
                <Button
                  size="sm"
                  variant={!rawJsonMode ? 'default' : 'outline'}
                  onPress={() => setRawJsonMode(false)}
                >
                  <ButtonIcon as={LayoutList} />
                  <ButtonText>Fields</ButtonText>
                </Button>
                <Button
                  size="sm"
                  variant={rawJsonMode ? 'default' : 'outline'}
                  onPress={() => setRawJsonMode(true)}
                >
                  <ButtonIcon as={Braces} />
                  <ButtonText>Raw JSONB</ButtonText>
                </Button>

                {meta && meta.totalPages > 1 ? (
                  <HStack space="xs" className="items-center pl-2">
                    <Button
                      size="icon"
                      variant="outline"
                      disabled={page <= 1}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ButtonIcon as={ChevronLeftIcon} />
                    </Button>
                    <Text size="xs" className="text-muted-foreground font-mono">
                      {meta.page}/{meta.totalPages}
                    </Text>
                    <Button
                      size="icon"
                      variant="outline"
                      disabled={page >= meta.totalPages}
                      onPress={() => setPage((p) => p + 1)}
                    >
                      <ButtonIcon as={ChevronRightIcon} />
                    </Button>
                  </HStack>
                ) : null}
              </HStack>
            </HStack>

            {loadingRecords ? (
              <VStack className="items-center py-10">
                <Spinner size="large" className="text-primary" />
              </VStack>
            ) : records.length === 0 ? (
              <Card className="rounded-2xl bg-card border border-border p-8 items-center">
                <VStack space="md" className="items-center max-w-sm">
                  <Box className="h-14 w-14 rounded-2xl bg-primary/15 border border-primary/40 items-center justify-center">
                    <Icon as={FileJson2} size="xl" className="text-primary" />
                  </Box>
                  <Heading size="md" bold className="text-foreground">
                    No documents in {collection.name}
                  </Heading>
                  <Text size="xs" className="text-muted-foreground text-center">
                    Insert a validated document manually or bulk import a JSON array
                    matching your schema.
                  </Text>
                  <Button
                    size="default"
                    onPress={() =>
                      router.push(`/collections/${collection.id}/record-editor`)
                    }
                  >
                    <ButtonIcon as={AddIcon} />
                    <ButtonText className="font-bold">Insert First Document</ButtonText>
                  </Button>
                </VStack>
              </Card>
            ) : (
              <VStack space="md">
                {records.map((rec) => (
                  <RecordCard
                    key={rec.id}
                    record={rec}
                    fields={collection.fields}
                    rawJsonMode={rawJsonMode}
                    onEdit={() =>
                      router.push(
                        `/collections/${collection.id}/record-editor?recordId=${rec.id}`,
                      )
                    }
                    onDelete={() => setRecordIdPendingDelete(rec.id)}
                  />
                ))}
              </VStack>
            )}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>

      {/* Delete Collection Modal */}
      <Modal
        isOpen={confirmDeleteCollection}
        onClose={() => setConfirmDeleteCollection(false)}
        size="sm"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Delete Collection?
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            <Text size="sm" className="text-muted-foreground">
              Deleting {collection.name} permanently deletes all its records and
              custom endpoints.
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="outline"
              onPress={() => setConfirmDeleteCollection(false)}
            >
              <ButtonText>Cancel</ButtonText>
            </Button>
            <Button
              variant="destructive"
              disabled={deleteCollectionMutation.isPending}
              onPress={() => void handleDeleteCollection()}
            >
              {deleteCollectionMutation.isPending ? <ButtonSpinner /> : null}
              <ButtonText>Delete</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Record Modal */}
      <Modal
        isOpen={Boolean(recordIdPendingDelete)}
        onClose={() => setRecordIdPendingDelete(null)}
        size="sm"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Delete Document?
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            <Text size="sm" className="text-muted-foreground">
              This document will be permanently removed from {collection.name}.
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onPress={() => setRecordIdPendingDelete(null)}>
              <ButtonText>Cancel</ButtonText>
            </Button>
            <Button
              variant="destructive"
              disabled={deleteRecordMutation.isPending}
              onPress={() => void handleConfirmDeleteRecord()}
            >
              {deleteRecordMutation.isPending ? <ButtonSpinner /> : null}
              <ButtonText>Delete</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Bulk JSON Import Modal */}
      <Modal
        isOpen={importVisible}
        onClose={() => setImportVisible(false)}
        size="lg"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Import JSON Documents
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            <VStack space="md">
              <Text size="xs" className="text-muted-foreground">
                Paste a JSON array matching {collection.name}&apos;s schema:
              </Text>
              {importError ? (
                <Alert
                  variant="destructive"
                  className="rounded-xl border-destructive/50 bg-destructive/10"
                >
                  <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                  <AlertText className="text-destructive flex-1">
                    {importError}
                  </AlertText>
                </Alert>
              ) : null}
              <Textarea className="rounded-xl bg-background h-48">
                <TextareaInput
                  value={importJsonText}
                  onChangeText={setImportJsonText}
                  className="font-mono text-xs"
                />
              </Textarea>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onPress={() => setImportVisible(false)}>
              <ButtonText>Cancel</ButtonText>
            </Button>
            <Button
              disabled={importMutation.isPending}
              onPress={() => void handleRunImport()}
            >
              {importMutation.isPending ? <ButtonSpinner /> : null}
              <ButtonText className="font-bold">Validate & Import</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* JSON Export Modal */}
      <Modal
        isOpen={exportVisible}
        onClose={() => setExportVisible(false)}
        size="lg"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Portable JSON Export
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            {exportLoading ? (
              <VStack className="items-center py-8">
                <Spinner size="large" className="text-primary" />
              </VStack>
            ) : (
              <Box className="rounded-xl bg-background border border-border p-4 max-h-64">
                <ScrollView>
                  <Text selectable size="xs" className="text-info font-mono">
                    {exportJsonText}
                  </Text>
                </ScrollView>
              </Box>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onPress={() => setExportVisible(false)}>
              <ButtonText>Close</ButtonText>
            </Button>
            <Button
              disabled={exportLoading}
              onPress={() => void handleCopyExport()}
            >
              <ButtonIcon
                as={
                  copiedExport
                    ? CheckIcon
                    : Platform.OS === 'web'
                      ? CopyIcon
                      : Share2
                }
              />
              <ButtonText className="font-bold">
                {copiedExport
                  ? 'Copied JSON!'
                  : Platform.OS === 'web'
                    ? 'Copy JSON'
                    : 'Share JSON'}
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
