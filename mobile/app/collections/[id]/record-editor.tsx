import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { FieldTypeBadge } from '@/components/FieldTypeBadge';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import {
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
} from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  FormControl,
  FormControlError,
  FormControlErrorIcon,
  FormControlErrorText,
  FormControlLabel,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
} from '@/components/ui/icon';
import { Input, InputField } from '@/components/ui/input';
import { KeyboardAvoidingView } from '@/components/ui/keyboard-avoiding-view';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import {
  useCollectionDetail,
  useCreateRecord,
  useRecordDetail,
  useUpdateRecord,
} from '@/hooks/useCollections';
import { MobileApiError } from '@/services/api-client';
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
            errors[field.key] = 'Must be a valid finite number';
          } else {
            payload[field.key] = parsedNum;
          }
          break;
        }
        case 'date': {
          if (!ISO_DATE_CHECK.test(strVal) || Number.isNaN(Date.parse(strVal))) {
            errors[field.key] =
              'Use ISO format (e.g. 2026-11-29 or 2026-11-29T10:00:00Z)';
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
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Spinner size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ResponsiveContainer className="px-5 pt-3 pb-2">
        <HStack space="md" className="items-center">
          <Button
            size="icon"
            variant="outline"
            className="rounded-xl"
            onPress={() => router.back()}
            accessibilityLabel="Back"
          >
            <ButtonIcon as={ArrowLeftIcon} />
          </Button>
          <VStack>
            <Text size="xs" bold className="text-primary font-mono">
              {collection.name.toUpperCase()}
            </Text>
            <Heading size="xl" bold className="text-foreground">
              {isEditing ? 'Edit Document' : 'New Document'}
            </Heading>
          </VStack>
        </HStack>
      </ResponsiveContainer>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 py-4 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          <ResponsiveContainer>
            <VStack space="lg">
              {serverError ? (
                <Alert
                  variant="destructive"
                  className="rounded-xl border-destructive/50 bg-destructive/10"
                >
                  <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                  <AlertText className="text-destructive flex-1">
                    {serverError}
                  </AlertText>
                </Alert>
              ) : null}

              <Card className="rounded-2xl bg-card border border-border p-5">
                <VStack space="lg">
                  {collection.fields.map((field) => {
                    const errMsg = fieldErrors[field.key];

                    if (field.type === 'boolean') {
                      return (
                        <HStack
                          key={field.key}
                          className="items-center justify-between rounded-xl bg-background border border-border p-4"
                        >
                          <FieldTypeBadge field={field} />
                          <Switch
                            value={Boolean(rawValues[field.key])}
                            onValueChange={(v) => setFieldValue(field.key, v)}
                            accessibilityLabel={field.key}
                          />
                        </HStack>
                      );
                    }

                    return (
                      <FormControl key={field.key} isInvalid={Boolean(errMsg)}>
                        <FormControlLabel className="mb-2">
                          <FieldTypeBadge field={field} />
                        </FormControlLabel>

                        {field.type === 'json' ? (
                          <Textarea className="rounded-xl bg-background h-28">
                            <TextareaInput
                              placeholder='{"key": "value"}'
                              value={
                                typeof rawValues[field.key] === 'string'
                                  ? (rawValues[field.key] as string)
                                  : ''
                              }
                              onChangeText={(t) => setFieldValue(field.key, t)}
                              className="font-mono text-xs"
                            />
                          </Textarea>
                        ) : (
                          <Input className="h-12 rounded-xl bg-background">
                            <InputField
                              placeholder={
                                field.type === 'date'
                                  ? '2026-11-29'
                                  : field.type === 'number'
                                    ? '0'
                                    : `Enter ${field.key}...`
                              }
                              value={
                                typeof rawValues[field.key] === 'string'
                                  ? (rawValues[field.key] as string)
                                  : ''
                              }
                              onChangeText={(t) => setFieldValue(field.key, t)}
                              keyboardType={
                                field.type === 'number' ? 'decimal-pad' : 'default'
                              }
                              autoCapitalize={
                                field.type === 'date' ? 'none' : 'sentences'
                              }
                              className={field.type === 'date' ? 'font-mono' : ''}
                            />
                          </Input>
                        )}

                        {field.type === 'date' ? (
                          <HStack space="xs" className="mt-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onPress={() =>
                                setFieldValue(
                                  field.key,
                                  new Date().toISOString().slice(0, 10),
                                )
                              }
                            >
                              <ButtonIcon as={CalendarClock} />
                              <ButtonText>Today</ButtonText>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onPress={() =>
                                setFieldValue(field.key, new Date().toISOString())
                              }
                            >
                              <ButtonText>Now (UTC)</ButtonText>
                            </Button>
                          </HStack>
                        ) : null}

                        {errMsg ? (
                          <FormControlError>
                            <FormControlErrorIcon as={AlertCircleIcon} />
                            <FormControlErrorText>{errMsg}</FormControlErrorText>
                          </FormControlError>
                        ) : null}
                      </FormControl>
                    );
                  })}
                </VStack>
              </Card>

              <Button
                size="lg"
                className="w-full rounded-xl h-12"
                disabled={isSaving}
                onPress={() => void handleSave()}
              >
                {isSaving ? (
                  <>
                    <ButtonSpinner />
                    <ButtonText>Saving document...</ButtonText>
                  </>
                ) : (
                  <>
                    <ButtonIcon as={CheckIcon} />
                    <ButtonText className="font-bold">
                      {isEditing ? 'Save Document Changes' : 'Insert Document'}
                    </ButtonText>
                  </>
                )}
              </Button>
            </VStack>
          </ResponsiveContainer>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
