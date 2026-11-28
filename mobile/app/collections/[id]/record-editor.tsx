import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Button,
  Chip,
  HelperText,
  IconButton,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useCollectionDetail,
  useCreateRecord,
  useRecordDetail,
  useUpdateRecord,
} from '@/hooks/useCollections';
import { MobileApiError } from '@/services/api-client';
import { cardShadow, palette } from '@/theme/theme';
import type { CollectionFieldDefinition } from '@/types/api';

const ISO_DATE_CHECK =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export default function RecordEditorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; recordId?: string }>();
  const collectionId = typeof params.id === 'string' ? params.id : '';
  const recordId = typeof params.recordId === 'string' ? params.recordId : undefined;
  const isEditing = Boolean(recordId);

  const { data: collection, isLoading: loadingCollection } =
    useCollectionDetail(collectionId);
  const { data: existingRecord, isLoading: loadingRecord } = useRecordDetail(recordId);

  const createMutation = useCreateRecord(collectionId);
  const updateMutation = useUpdateRecord(collectionId, recordId ?? '');

  const [rawValues, setRawValues] = useState<Record<string, string | boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!collection) {
      return;
    }

    const nextState: Record<string, string | boolean> = {};
    for (const field of collection.fields) {
      const existingVal = existingRecord?.data?.[field.key];
      if (field.type === 'boolean') {
        nextState[field.key] = typeof existingVal === 'boolean' ? existingVal : false;
      } else if (field.type === 'json') {
        nextState[field.key] =
          existingVal !== undefined && existingVal !== null
            ? JSON.stringify(existingVal, null, 2)
            : '';
      } else {
        nextState[field.key] =
          existingVal !== undefined && existingVal !== null ? String(existingVal) : '';
      }
    }
    setRawValues(nextState);
  }, [collection, existingRecord]);

  const setFieldValue = (key: string, value: string | boolean) => {
    setRawValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const buildValidatedPayload = (
    fields: CollectionFieldDefinition[],
  ): Record<string, unknown> | null => {
    const errors: Record<string, string> = {};
    const payload: Record<string, unknown> = {};

    for (const field of fields) {
      const current = rawValues[field.key];

      if (field.type === 'boolean') {
        payload[field.key] = Boolean(current);
        continue;
      }

      const strVal = typeof current === 'string' ? current.trim() : '';

      if (!strVal) {
        if (field.required) {
          errors[field.key] = `${field.key} is required`;
        } else if (isEditing) {
          payload[field.key] = null;
        }
        continue;
      }

      switch (field.type) {
        case 'string':
          payload[field.key] = typeof current === 'string' ? current : strVal;
          break;
        case 'number': {
          const parsedNum = Number(strVal);
          if (!Number.isFinite(parsedNum)) {
            errors[field.key] = 'Must be a valid number';
          } else {
            payload[field.key] = parsedNum;
          }
          break;
        }
        case 'date': {
          if (!ISO_DATE_CHECK.test(strVal) || Number.isNaN(Date.parse(strVal))) {
            errors[field.key] = 'Use ISO format (e.g. 2026-11-28 or 2026-11-28T10:00:00Z)';
          } else {
            payload[field.key] = strVal;
          }
          break;
        }
        case 'json': {
          try {
            const parsedJson = JSON.parse(strVal) as unknown;
            if (typeof parsedJson !== 'object' || parsedJson === null) {
              errors[field.key] = 'Must be a JSON object or array';
            } else {
              payload[field.key] = parsedJson;
            }
          } catch {
            errors[field.key] = 'Invalid JSON syntax';
          }
          break;
        }
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0 ? payload : null;
  };

  const handleSave = async () => {
    if (!collection) {
      return;
    }
    setServerError(null);

    const payload = buildValidatedPayload(collection.fields);
    if (!payload) {
      return;
    }

    try {
      if (isEditing) {
        await updateMutation.mutateAsync(payload);
      } else {
        await createMutation.mutateAsync(payload);
      }
      router.back();
    } catch (err) {
      if (err instanceof MobileApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to save record.');
      }
    }
  };

  if (loadingCollection || (isEditing && loadingRecord) || !collection) {
    return (
      <SafeAreaView style={styles.centeredScreen}>
        <ActivityIndicator animating color={palette.violetPrimary} />
      </SafeAreaView>
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          iconColor={palette.textPrimary}
          onPress={() => router.back()}
          accessibilityLabel="Back"
        />
        <View>
          <Text variant="titleLarge" style={styles.topTitle}>
            {isEditing ? 'Edit Record' : 'New Record'}
          </Text>
          <Text variant="bodySmall" style={styles.topSubtitle}>
            {collection.name}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {serverError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={18}
                color={palette.rose}
              />
              <Text variant="bodySmall" style={styles.errorText}>
                {serverError}
              </Text>
            </View>
          ) : null}

          <View style={[styles.formCard, cardShadow]}>
            {collection.fields.map((field) => {
              const label = `${field.key}${field.required ? ' *' : ''} (${field.type})`;
              const errMsg = fieldErrors[field.key];

              if (field.type === 'boolean') {
                return (
                  <View key={field.key} style={styles.booleanFieldBox}>
                    <View>
                      <Text variant="bodyLarge" style={styles.boolKeyText}>
                        {field.key}
                      </Text>
                      <Text variant="labelSmall" style={styles.boolTypeHint}>
                        boolean {field.required ? '· required' : ''}
                      </Text>
                    </View>
                    <Switch
                      value={Boolean(rawValues[field.key])}
                      onValueChange={(v) => setFieldValue(field.key, v)}
                      color={palette.violetPrimary}
                      accessibilityLabel={field.key}
                    />
                  </View>
                );
              }

              return (
                <View key={field.key} style={styles.fieldWrapper}>
                  <TextInput
                    mode="outlined"
                    label={label}
                    value={typeof rawValues[field.key] === 'string' ? (rawValues[field.key] as string) : ''}
                    onChangeText={(text) => setFieldValue(field.key, text)}
                    keyboardType={field.type === 'number' ? 'decimal-pad' : 'default'}
                    autoCapitalize={
                      field.type === 'date' || field.type === 'json' ? 'none' : 'sentences'
                    }
                    multiline={field.type === 'json'}
                    numberOfLines={field.type === 'json' ? 4 : 1}
                    placeholder={
                      field.type === 'date'
                        ? '2026-11-28'
                        : field.type === 'json'
                          ? '{"tag": "value"}'
                          : undefined
                    }
                    error={Boolean(errMsg)}
                    style={[
                      styles.input,
                      field.type === 'json' && styles.jsonInput,
                    ]}
                    outlineStyle={styles.inputOutline}
                  />

                  {field.type === 'date' ? (
                    <View style={styles.helperChipsRow}>
                      <Chip
                        compact
                        onPress={() =>
                          setFieldValue(
                            field.key,
                            new Date().toISOString().slice(0, 10),
                          )
                        }
                        style={styles.quickChip}
                        textStyle={styles.quickChipText}
                      >
                        Today
                      </Chip>
                      <Chip
                        compact
                        onPress={() =>
                          setFieldValue(field.key, new Date().toISOString())
                        }
                        style={styles.quickChip}
                        textStyle={styles.quickChipText}
                      >
                        Now (UTC)
                      </Chip>
                    </View>
                  ) : null}

                  {errMsg ? (
                    <HelperText type="error" visible>
                      {errMsg}
                    </HelperText>
                  ) : null}
                </View>
              );
            })}
          </View>

          <Button
            mode="contained"
            onPress={() => void handleSave()}
            loading={isSaving}
            disabled={isSaving}
            style={styles.saveButton}
            contentStyle={styles.saveContent}
            labelStyle={styles.saveLabel}
          >
            {isEditing ? 'Save Record Changes' : 'Create Record'}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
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
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topTitle: {
    color: palette.textPrimary,
    fontWeight: '800',
  },
  topSubtitle: {
    color: palette.violetLight,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
    gap: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.roseContainer,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: '#FECDD3',
    flex: 1,
  },
  formCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 18,
    gap: 14,
  },
  fieldWrapper: {
    gap: 4,
  },
  input: {
    backgroundColor: palette.bgElevated,
  },
  jsonInput: {
    fontFamily: 'monospace',
    fontSize: 13,
  },
  inputOutline: {
    borderRadius: 12,
  },
  helperChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  quickChip: {
    backgroundColor: palette.bgElevated,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  quickChipText: {
    color: palette.cyanAccent,
    fontSize: 11,
  },
  booleanFieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.bgElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  boolKeyText: {
    color: palette.textPrimary,
    fontWeight: '600',
  },
  boolTypeHint: {
    color: palette.textSecondary,
  },
  saveButton: {
    borderRadius: 14,
  },
  saveContent: {
    height: 50,
  },
  saveLabel: {
    fontWeight: '700',
    fontSize: 15,
  },
});
