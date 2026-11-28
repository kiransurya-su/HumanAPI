import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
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
  useCreateCollection,
  useUpdateCollection,
} from '@/hooks/useCollections';
import {
  collectionFormSchema,
  FIELD_TYPE_OPTIONS,
  type CollectionFormValues,
} from '@/schemas/collection.schemas';
import { MobileApiError } from '@/services/api-client';
import { cardShadow, palette } from '@/theme/theme';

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
      fields: [{ key: 'title', type: 'string', required: true }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'fields',
  });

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
      <SafeAreaView style={styles.centeredScreen}>
        <ActivityIndicator animating color={palette.violetPrimary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          iconColor={palette.textPrimary}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        />
        <Text variant="titleLarge" style={styles.topTitle}>
          {isEditing ? 'Edit Collection Schema' : 'New Collection'}
        </Text>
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

          <View style={[styles.card, cardShadow]}>
            <Text variant="titleSmall" style={styles.sectionTitle}>
              Collection Metadata
            </Text>

            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <View>
                  <TextInput
                    mode="outlined"
                    label="Collection name"
                    placeholder="Reading List"
                    accessibilityLabel="Collection name"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.name)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                  />
                  {errors.name ? (
                    <HelperText type="error" visible>
                      {errors.name.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGap}>
                  <TextInput
                    mode="outlined"
                    label="Description (optional)"
                    placeholder="Books read and rated throughout the year"
                    accessibilityLabel="Collection description"
                    multiline
                    numberOfLines={2}
                    value={value ?? ''}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.description)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                  />
                  {errors.description ? (
                    <HelperText type="error" visible>
                      {errors.description.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />
          </View>

          <View style={styles.schemaHeaderRow}>
            <View>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Field Definitions ({fields.length})
              </Text>
              <Text variant="bodySmall" style={styles.schemaHint}>
                Every record write is validated against these types.
              </Text>
            </View>
            <Button
              mode="contained-tonal"
              compact
              icon="plus"
              onPress={() => append({ key: '', type: 'string', required: false })}
            >
              Add Field
            </Button>
          </View>

          {fields.map((item, index) => (
            <View key={item.id} style={[styles.fieldCard, cardShadow]}>
              <View style={styles.fieldHeaderRow}>
                <Text variant="labelLarge" style={styles.fieldIndexLabel}>
                  Field #{index + 1}
                </Text>
                {fields.length > 1 ? (
                  <IconButton
                    icon="trash-can-outline"
                    size={18}
                    iconColor={palette.rose}
                    onPress={() => remove(index)}
                    accessibilityLabel={`Remove field ${index + 1}`}
                  />
                ) : null}
              </View>

              <Controller
                control={control}
                name={`fields.${index}.key`}
                render={({ field: { onChange, onBlur, value } }) => (
                  <View>
                    <TextInput
                      mode="outlined"
                      label="Field key (e.g. author_name)"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      error={Boolean(errors.fields?.[index]?.key)}
                      outlineStyle={styles.inputOutline}
                      style={styles.input}
                    />
                    {errors.fields?.[index]?.key ? (
                      <HelperText type="error" visible>
                        {errors.fields[index]?.key?.message}
                      </HelperText>
                    ) : null}
                  </View>
                )}
              />

              <Text variant="labelMedium" style={styles.typePickerLabel}>
                Data Type
              </Text>
              <Controller
                control={control}
                name={`fields.${index}.type`}
                render={({ field: { onChange, value } }) => (
                  <View style={styles.typeChipsRow}>
                    {FIELD_TYPE_OPTIONS.map((typeOption) => {
                      const selected = value === typeOption;
                      return (
                        <Chip
                          key={typeOption}
                          selected={selected}
                          showSelectedCheck={false}
                          onPress={() => onChange(typeOption)}
                          style={[
                            styles.typeChip,
                            selected && styles.typeChipSelected,
                          ]}
                          textStyle={[
                            styles.typeChipText,
                            selected && styles.typeChipTextSelected,
                          ]}
                        >
                          {typeOption}
                        </Chip>
                      );
                    })}
                  </View>
                )}
              />

              <Controller
                control={control}
                name={`fields.${index}.required`}
                render={({ field: { onChange, value } }) => (
                  <View style={styles.requiredRow}>
                    <Text variant="bodyMedium" style={styles.requiredLabel}>
                      Required on every record
                    </Text>
                    <Switch
                      value={value}
                      onValueChange={onChange}
                      color={palette.violetPrimary}
                      accessibilityLabel={`Field ${index + 1} required`}
                    />
                  </View>
                )}
              />
            </View>
          ))}

          <Button
            mode="contained"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
            disabled={isSubmitting}
            style={styles.saveButton}
            contentStyle={styles.saveButtonContent}
            labelStyle={styles.saveButtonLabel}
          >
            {isEditing ? 'Save Schema Changes' : 'Create Collection'}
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 14,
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
  card: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 18,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
    marginBottom: 10,
  },
  input: {
    backgroundColor: palette.bgElevated,
  },
  inputOutline: {
    borderRadius: 12,
  },
  fieldGap: {
    marginTop: 12,
  },
  schemaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  schemaHint: {
    color: palette.textSecondary,
    marginTop: -6,
  },
  fieldCard: {
    backgroundColor: palette.bgSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 16,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldIndexLabel: {
    color: palette.violetLight,
    fontWeight: '700',
  },
  typePickerLabel: {
    color: palette.textSecondary,
    marginTop: 12,
    marginBottom: 8,
  },
  typeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    backgroundColor: palette.bgElevated,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  typeChipSelected: {
    backgroundColor: palette.violetContainer,
    borderColor: palette.violetPrimary,
  },
  typeChipText: {
    color: palette.textSecondary,
  },
  typeChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  requiredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.borderSubtle,
  },
  requiredLabel: {
    color: palette.textPrimary,
  },
  saveButton: {
    marginTop: 12,
    borderRadius: 14,
  },
  saveButtonContent: {
    height: 50,
  },
  saveButtonLabel: {
    fontWeight: '700',
    fontSize: 15,
  },
});
