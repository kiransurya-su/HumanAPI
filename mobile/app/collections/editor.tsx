import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Braces,
  CalendarClock,
  Hash,
  ToggleLeft,
  Trash2,
  Type,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Platform } from 'react-native';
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
import {
  FormControl,
  FormControlError,
  FormControlErrorIcon,
  FormControlErrorText,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AddIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
  Icon,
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
  useCreateCollection,
  useUpdateCollection,
} from '@/hooks/useCollections';
import {
  collectionFormSchema,
  FIELD_TYPE_OPTIONS,
  type CollectionFormValues,
} from '@/schemas/collection.schemas';
import { MobileApiError } from '@/services/api-client';
import type { CollectionFieldType } from '@/types/api';

const TYPE_ICONS: Record<CollectionFieldType, React.ElementType> = {
  string: Type,
  number: Hash,
  boolean: ToggleLeft,
  date: CalendarClock,
  json: Braces,
};

export default function CollectionEditorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = typeof params.id === 'string' ? params.id : undefined;
  const isEditing = Boolean(editId);

  const { data: existing, isLoading: loadingExisting } = useCollectionDetail(editId);
  const createMutation = useCreateCollection();
  const updateMutation = useUpdateCollection(editId ?? '');

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CollectionFormValues>({
    resolver: zodResolver(collectionFormSchema),
    defaultValues: {
      name: '',
      description: '',
      fields: [
        { key: 'title', type: 'string', required: true },
        { key: 'rating', type: 'number', required: false },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'fields',
  });

  const watchedFields = useWatch({ control, name: 'fields' });

  const sampleJsonPreview = useMemo(() => {
    const obj: Record<string, unknown> = {};
    for (const f of watchedFields ?? []) {
      const k = f?.key?.trim() || 'field_key';
      switch (f?.type) {
        case 'string':
          obj[k] = 'Sample string';
          break;
        case 'number':
          obj[k] = 4.9;
          break;
        case 'boolean':
          obj[k] = true;
          break;
        case 'date':
          obj[k] = '2026-11-29';
          break;
        case 'json':
          obj[k] = { tag: 'featured' };
          break;
      }
    }
    return JSON.stringify(obj, null, 2);
  }, [watchedFields]);

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        description: existing.description ?? '',
        fields: existing.fields,
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: CollectionFormValues) => {
    setServerError(null);
    const payload = {
      name: values.name.trim(),
      description: values.description?.trim() ? values.description.trim() : null,
      fields: values.fields.map((f) => ({
        key: f.key.trim(),
        type: f.type,
        required: f.required,
      })),
    };

    try {
      if (isEditing && editId) {
        await updateMutation.mutateAsync(payload);
        router.back();
      } else {
        const created = await createMutation.mutateAsync(payload);
        router.replace(`/collections/${created.id}`);
      }
    } catch (err) {
      if (err instanceof MobileApiError) {
        setServerError(err.message);
      } else {
        setServerError('Could not save collection schema.');
      }
    }
  };

  if (isEditing && loadingExisting) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Spinner size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ResponsiveContainer className="px-5 pt-3 pb-2">
        <HStack space="md" className="items-center">
          <Button
            size="icon"
            variant="outline"
            className="rounded-xl"
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <ButtonIcon as={ArrowLeftIcon} />
          </Button>
          <VStack>
            <Text size="xs" bold className="text-primary font-mono">
              SCHEMA DESIGNER
            </Text>
            <Heading size="xl" bold className="text-foreground">
              {isEditing ? 'Edit Collection Schema' : 'New Collection'}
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
                <VStack space="md">
                  <Heading size="md" bold className="text-foreground">
                    Collection Identity
                  </Heading>

                  <Controller
                    control={control}
                    name="name"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormControl isInvalid={Boolean(errors.name)}>
                        <FormControlLabel>
                          <FormControlLabelText>Collection name</FormControlLabelText>
                        </FormControlLabel>
                        <Input className="h-12 rounded-xl bg-background">
                          <InputField
                            placeholder="Reading List"
                            accessibilityLabel="Collection name"
                            value={value}
                            onBlur={onBlur}
                            onChangeText={onChange}
                          />
                        </Input>
                        {errors.name ? (
                          <FormControlError>
                            <FormControlErrorIcon as={AlertCircleIcon} />
                            <FormControlErrorText>
                              {errors.name.message}
                            </FormControlErrorText>
                          </FormControlError>
                        ) : null}
                      </FormControl>
                    )}
                  />

                  <Controller
                    control={control}
                    name="description"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormControl isInvalid={Boolean(errors.description)}>
                        <FormControlLabel>
                          <FormControlLabelText>
                            Description (optional)
                          </FormControlLabelText>
                        </FormControlLabel>
                        <Textarea className="rounded-xl bg-background h-20">
                          <TextareaInput
                            placeholder="Books read and rated throughout the year"
                            accessibilityLabel="Collection description"
                            value={value ?? ''}
                            onBlur={onBlur}
                            onChangeText={onChange}
                          />
                        </Textarea>
                        {errors.description ? (
                          <FormControlError>
                            <FormControlErrorIcon as={AlertCircleIcon} />
                            <FormControlErrorText>
                              {errors.description.message}
                            </FormControlErrorText>
                          </FormControlError>
                        ) : null}
                      </FormControl>
                    )}
                  />
                </VStack>
              </Card>

              <HStack className="items-center justify-between">
                <VStack>
                  <Heading size="md" bold className="text-foreground">
                    Typed Fields ({fields.length})
                  </Heading>
                  <Text size="xs" className="text-muted-foreground">
                    Validated strictly on every write and bulk import
                  </Text>
                </VStack>

                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() =>
                    append({ key: '', type: 'string', required: false })
                  }
                >
                  <ButtonIcon as={AddIcon} />
                  <ButtonText>Add Field</ButtonText>
                </Button>
              </HStack>

              <VStack space="md">
                {fields.map((item, index) => (
                  <Card
                    key={item.id}
                    className="rounded-2xl bg-card border border-border p-5"
                  >
                    <VStack space="md">
                      <HStack className="items-center justify-between">
                        <Badge className="rounded-md bg-primary/15 border border-primary/40">
                          <BadgeText className="text-primary font-mono">
                            FIELD #{index + 1}
                          </BadgeText>
                        </Badge>
                        {fields.length > 1 ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            onPress={() => remove(index)}
                            accessibilityLabel={`Remove field ${index + 1}`}
                          >
                            <ButtonIcon as={Trash2} className="text-destructive" />
                          </Button>
                        ) : null}
                      </HStack>

                      <Controller
                        control={control}
                        name={`fields.${index}.key`}
                        render={({ field: { onChange, onBlur, value } }) => (
                          <FormControl
                            isInvalid={Boolean(errors.fields?.[index]?.key)}
                          >
                            <FormControlLabel>
                              <FormControlLabelText>
                                Field key (letters, numbers, _)
                              </FormControlLabelText>
                            </FormControlLabel>
                            <Input className="h-11 rounded-xl bg-background">
                              <InputField
                                placeholder="author_name"
                                autoCapitalize="none"
                                autoCorrect={false}
                                className="font-mono"
                                value={value}
                                onBlur={onBlur}
                                onChangeText={onChange}
                              />
                            </Input>
                            {errors.fields?.[index]?.key ? (
                              <FormControlError>
                                <FormControlErrorIcon as={AlertCircleIcon} />
                                <FormControlErrorText>
                                  {errors.fields[index]?.key?.message}
                                </FormControlErrorText>
                              </FormControlError>
                            ) : null}
                          </FormControl>
                        )}
                      />

                      <VStack space="xs">
                        <Text size="sm" bold className="text-foreground">
                          Data Type
                        </Text>
                        <Controller
                          control={control}
                          name={`fields.${index}.type`}
                          render={({ field: { onChange, value } }) => (
                            <HStack space="xs" className="flex-wrap">
                              {FIELD_TYPE_OPTIONS.map((typeOption) => {
                                const selected = value === typeOption;
                                const TypeIcon = TYPE_ICONS[typeOption];
                                return (
                                  <Button
                                    key={typeOption}
                                    size="sm"
                                    variant={selected ? 'default' : 'outline'}
                                    onPress={() => onChange(typeOption)}
                                  >
                                    <ButtonIcon as={TypeIcon} />
                                    <ButtonText className="font-mono">
                                      {typeOption}
                                    </ButtonText>
                                  </Button>
                                );
                              })}
                            </HStack>
                          )}
                        />
                      </VStack>

                      <Divider className="bg-border" />

                      <Controller
                        control={control}
                        name={`fields.${index}.required`}
                        render={({ field: { onChange, value } }) => (
                          <HStack className="items-center justify-between">
                            <VStack>
                              <Text size="sm" bold className="text-foreground">
                                Required field
                              </Text>
                              <Text size="xs" className="text-muted-foreground">
                                Reject writes missing this key
                              </Text>
                            </VStack>
                            <Switch
                              value={value}
                              onValueChange={onChange}
                              accessibilityLabel={`Field ${index + 1} required`}
                            />
                          </HStack>
                        )}
                      />
                    </VStack>
                  </Card>
                ))}
              </VStack>

              {/* Live JSONB Preview */}
              <Card className="rounded-2xl bg-card border border-border p-4">
                <VStack space="sm">
                  <HStack space="xs" className="items-center">
                    <Icon as={Braces} size="sm" className="text-info" />
                    <Text size="xs" bold className="text-info font-mono">
                      LIVE JSONB DOCUMENT PREVIEW
                    </Text>
                  </HStack>
                  <Box className="rounded-xl bg-background border border-border p-3.5">
                    <Text size="xs" className="text-primary font-mono">
                      {sampleJsonPreview}
                    </Text>
                  </Box>
                </VStack>
              </Card>

              <Button
                size="lg"
                className="w-full rounded-xl h-12"
                disabled={isSubmitting}
                onPress={handleSubmit(onSubmit)}
              >
                {isSubmitting ? (
                  <>
                    <ButtonSpinner />
                    <ButtonText>Saving schema...</ButtonText>
                  </>
                ) : (
                  <>
                    <ButtonIcon as={CheckIcon} />
                    <ButtonText className="font-bold">
                      {isEditing ? 'Save Schema Changes' : 'Create Collection'}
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
