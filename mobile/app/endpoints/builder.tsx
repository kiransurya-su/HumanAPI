import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowUpDown,
  Braces,
  Database,
  Eye,
  Globe,
  Lock,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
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
import {
  FormControl,
  FormControlHelper,
  FormControlHelperText,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { KeyboardAvoidingView } from '@/components/ui/keyboard-avoiding-view';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import { useCollectionsList } from '@/hooks/useCollections';
import {
  useCreateEndpoint,
  useEndpointDetail,
  usePreviewDraftEndpoint,
  useUpdateEndpoint,
} from '@/hooks/useEndpoints';
import {
  ALLOWED_OPERATORS_BY_TYPE,
  endpointIdentitySchema,
  OPERATOR_LABELS,
  slugifyEndpointName,
} from '@/schemas/endpoints.schemas';
import { MobileApiError } from '@/services/api-client';
import type {
  CollectionFieldDefinition,
  EndpointAllowedFilter,
  EndpointPreviewResponse,
  FilterOperator,
  SortDirection,
} from '@/types/api';

type BuilderStep = 1 | 2 | 3 | 4 | 5 | 6;

const WIZARD_STEPS: ReadonlyArray<{ step: BuilderStep; shortLabel: string; title: string }> = [
  { step: 1, shortLabel: '1. Source', title: 'Select Source Collection' },
  { step: 2, shortLabel: '2. Route', title: 'Endpoint Name & Slug' },
  { step: 3, shortLabel: '3. Fields', title: 'Field Projection' },
  { step: 4, shortLabel: '4. Filters', title: 'Whitelisted Filter Rules' },
  { step: 5, shortLabel: '5. Sort', title: 'Default Sort Order' },
  { step: 6, shortLabel: '6. Preview', title: 'Live Preview & Publish' },
];

export default function ApiBuilderWizardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; collectionId?: string }>();
  const editingEndpointId = typeof params.id === 'string' ? params.id : undefined;
  const preselectedCollectionId =
    typeof params.collectionId === 'string' ? params.collectionId : undefined;
  const isEditing = Boolean(editingEndpointId);

  const { data: collections, isLoading: loadingCollections } = useCollectionsList();
  const { data: existingEndpoint, isLoading: loadingExisting } =
    useEndpointDetail(editingEndpointId);

  const createMutation = useCreateEndpoint();
  const updateMutation = useUpdateEndpoint();
  const previewMutation = usePreviewDraftEndpoint();

  const [step, setStep] = useState<BuilderStep>(1);
  const [hydratedEdit, setHydratedEdit] = useState(false);

  const [collectionId, setCollectionId] = useState<string>(
    preselectedCollectionId ?? '',
  );
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [filterMap, setFilterMap] = useState<Record<string, FilterOperator[]>>({});
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [livePreview, setLivePreview] = useState<EndpointPreviewResponse | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const selectedCollection = useMemo(
    () => collections?.find((c) => c.id === collectionId) ?? null,
    [collections, collectionId],
  );

  const collectionFields: CollectionFieldDefinition[] = useMemo(() => {
    if (selectedCollection) {
      return selectedCollection.fields;
    }
    if (existingEndpoint) {
      return existingEndpoint.collectionFields;
    }
    return [];
  }, [selectedCollection, existingEndpoint]);

  // Hydrate form state when editing an existing endpoint
  useEffect(() => {
    if (!isEditing || !existingEndpoint || hydratedEdit) {
      return;
    }
    setCollectionId(existingEndpoint.collectionId);
    setName(existingEndpoint.name);
    setSlug(existingEndpoint.slug);
    setSlugManuallyEdited(true);
    setIsActive(existingEndpoint.isActive);
    setSelectedFields(existingEndpoint.selectedFields);

    const nextFilterMap: Record<string, FilterOperator[]> = {};
    for (const rule of existingEndpoint.allowedFilters) {
      nextFilterMap[rule.field] = [...rule.operators];
    }
    setFilterMap(nextFilterMap);
    setSortField(existingEndpoint.sort?.field ?? null);
    setSortDirection(existingEndpoint.sort?.direction ?? 'desc');
    setStep(2);
    setHydratedEdit(true);
  }, [isEditing, existingEndpoint, hydratedEdit]);

  // Hydrate initial defaults when collectionId is preselected in create mode
  useEffect(() => {
    if (
      isEditing ||
      !preselectedCollectionId ||
      !collections ||
      selectedFields.length > 0
    ) {
      return;
    }
    const target = collections.find((c) => c.id === preselectedCollectionId);
    if (target) {
      setCollectionId(target.id);
      setSelectedFields(target.fields.map((f) => f.key));
      if (!name) {
        const defaultName = `Public ${target.name}`;
        setName(defaultName);
        setSlug(slugifyEndpointName(target.name));
      }
      setStep(2);
    }
  }, [isEditing, preselectedCollectionId, collections, selectedFields.length, name]);

  const handleSelectCollection = (id: string) => {
    if (isEditing) return;
    const col = collections?.find((c) => c.id === id);
    if (!col) return;

    setCollectionId(col.id);
    setSelectedFields(col.fields.map((f) => f.key));
    setFilterMap({});
    setSortField(null);
    setLivePreview(null);
    setValidationError(null);

    if (!name || !slugManuallyEdited) {
      const nextName = `Public ${col.name}`;
      setName(nextName);
      setSlug(slugifyEndpointName(col.name));
    }
  };

  const handleNameChange = (nextName: string) => {
    setName(nextName);
    if (!slugManuallyEdited) {
      setSlug(slugifyEndpointName(nextName));
    }
  };

  const handleSlugChange = (nextSlug: string) => {
    setSlugManuallyEdited(true);
    setSlug(
      nextSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-{2,}/g, '-'),
    );
  };

  const toggleProjectedField = (fieldKey: string) => {
    setSelectedFields((prev) => {
      if (prev.includes(fieldKey)) {
        if (prev.length <= 1) {
          setValidationError('At least one field must remain projected.');
          return prev;
        }
        setValidationError(null);
        return prev.filter((k) => k !== fieldKey);
      }
      setValidationError(null);
      return [...prev, fieldKey];
    });
  };

  const toggleFilterOperator = (fieldKey: string, op: FilterOperator) => {
    setFilterMap((prev) => {
      const current = prev[fieldKey] ?? [];
      const nextOps = current.includes(op)
        ? current.filter((item) => item !== op)
        : [...current, op];

      const copy = { ...prev };
      if (nextOps.length === 0) {
        delete copy[fieldKey];
      } else {
        copy[fieldKey] = nextOps;
      }
      return copy;
    });
  };

  const allowedFiltersList: EndpointAllowedFilter[] = useMemo(() => {
    return Object.entries(filterMap)
      .filter(([, ops]) => ops.length > 0)
      .map(([field, operators]) => ({ field, operators }));
  }, [filterMap]);

  const sortableFields = useMemo(
    () => collectionFields.filter((f) => f.type !== 'json'),
    [collectionFields],
  );

  const runServerPreview = async () => {
    if (!collectionId || selectedFields.length === 0) {
      return;
    }
    try {
      const res = await previewMutation.mutateAsync({
        collectionId,
        slug: slug.trim().length >= 2 ? slug.trim() : 'preview-endpoint',
        selectedFields,
        allowedFilters: allowedFiltersList,
        sort: sortField ? { field: sortField, direction: sortDirection } : null,
        limit: 5,
      });
      setLivePreview(res);
    } catch (err) {
      if (err instanceof MobileApiError) {
        setValidationError(err.message);
      }
    }
  };

  const validateUpToStep = (targetStep: BuilderStep): boolean => {
    setValidationError(null);

    if (targetStep >= 2 && !collectionId) {
      setValidationError('Choose a source collection to continue.');
      return false;
    }

    if (targetStep >= 3) {
      const parsed = endpointIdentitySchema.safeParse({ name, slug });
      if (!parsed.success) {
        setValidationError(parsed.error.issues[0]?.message ?? 'Invalid name or slug');
        return false;
      }
    }

    if (targetStep >= 4 && selectedFields.length === 0) {
      setValidationError('Select at least one field to project in the response.');
      return false;
    }

    return true;
  };

  const goToStep = (nextStep: BuilderStep) => {
    if (nextStep > step && !validateUpToStep(nextStep)) {
      return;
    }
    setStep(nextStep);
    if (nextStep === 6) {
      void runServerPreview();
    }
  };

  const handleSaveEndpoint = async () => {
    if (!validateUpToStep(6)) {
      return;
    }

    setValidationError(null);
    const sortPayload = sortField
      ? { field: sortField, direction: sortDirection }
      : null;

    try {
      if (isEditing && editingEndpointId) {
        const updated = await updateMutation.mutateAsync({
          id: editingEndpointId,
          input: {
            name: name.trim(),
            slug: slug.trim(),
            selectedFields,
            allowedFilters: allowedFiltersList,
            sort: sortPayload,
            isActive,
          },
        });
        router.replace(`/endpoints/${updated.id}`);
      } else {
        const created = await createMutation.mutateAsync({
          collectionId,
          name: name.trim(),
          slug: slug.trim(),
          selectedFields,
          allowedFilters: allowedFiltersList,
          sort: sortPayload,
          isActive,
        });
        router.replace(`/endpoints/${created.id}`);
      }
    } catch (err) {
      if (err instanceof MobileApiError) {
        const detail = err.details?.[0]
          ? ` (${err.details[0].path}: ${err.details[0].message})`
          : '';
        setValidationError(`${err.message}${detail}`);
      } else {
        setValidationError('Unable to save custom endpoint.');
      }
    }
  };

  const handleCopyCurl = async () => {
    const text =
      livePreview?.sampleCurl ??
      `curl -s "${MOBILE_ENV.API_URL}/v1/data/${slug || 'endpoint'}" -H "Authorization: Bearer hapi_prefix_secret"`;
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard
    ) {
      await navigator.clipboard.writeText(text);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    }
  };

  if (loadingCollections || (isEditing && loadingExisting)) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Spinner size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const currentStepMeta = WIZARD_STEPS.find((s) => s.step === step)!;
  const privateFieldsCount = Math.max(
    0,
    collectionFields.length - selectedFields.length,
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Top Bar */}
      <ResponsiveContainer className="px-5 pt-3 pb-2">
        <HStack space="md" className="items-center justify-between">
          <HStack space="md" className="items-center flex-1 pr-2">
            <Button
              size="icon"
              variant="outline"
              className="rounded-xl"
              onPress={() => router.back()}
              accessibilityLabel="Exit API Builder"
            >
              <ButtonIcon as={ArrowLeftIcon} />
            </Button>
            <VStack className="flex-1">
              <Text size="xs" bold className="text-primary font-mono">
                {isEditing ? 'CONFIGURE ENDPOINT' : 'MULTI-STEP API BUILDER'}
              </Text>
              <Heading size="lg" bold isTruncated className="text-foreground">
                {currentStepMeta.title}
              </Heading>
            </VStack>
          </HStack>

          <Badge className="rounded-md bg-primary/15 border border-primary/40">
            <BadgeText className="text-primary font-mono">
              STEP {step}/6
            </BadgeText>
          </Badge>
        </HStack>
      </ResponsiveContainer>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 py-3 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          <ResponsiveContainer>
            <VStack space="lg">
              {/* Interactive Step Progress Strip */}
              <HStack space="xs" className="flex-wrap">
                {WIZARD_STEPS.map((item) => {
                  const isCurrent = item.step === step;
                  const isDone = item.step < step;
                  const isDisabled = isEditing && item.step === 1;

                  return (
                    <Button
                      key={item.step}
                      size="sm"
                      disabled={isDisabled}
                      variant={
                        isCurrent ? 'default' : isDone ? 'secondary' : 'outline'
                      }
                      onPress={() => goToStep(item.step)}
                    >
                      {isDone ? <ButtonIcon as={CheckIcon} /> : null}
                      <ButtonText>{item.shortLabel}</ButtonText>
                    </Button>
                  );
                })}
              </HStack>

              {validationError ? (
                <Alert
                  variant="destructive"
                  className="rounded-xl border-destructive/50 bg-destructive/10"
                >
                  <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                  <AlertText className="text-destructive flex-1">
                    {validationError}
                  </AlertText>
                </Alert>
              ) : null}

              {/* STEP 1: Source Collection */}
              {step === 1 ? (
                <VStack space="md">
                  <Text size="sm" className="text-muted-foreground">
                    Choose which personal collection this read-only endpoint will
                    query.
                  </Text>

                  {!collections || collections.length === 0 ? (
                    <Card className="rounded-2xl bg-card border border-border p-6 items-center">
                      <VStack space="md" className="items-center">
                        <Text size="sm" className="text-muted-foreground text-center">
                          You don&apos;t have any collections yet. Create a collection
                          first to expose it as an API.
                        </Text>
                        <Button onPress={() => router.push('/collections/editor')}>
                          <ButtonText className="font-bold">
                            Create Collection
                          </ButtonText>
                        </Button>
                      </VStack>
                    </Card>
                  ) : (
                    <VStack space="sm">
                      {collections.map((col) => {
                        const active = col.id === collectionId;
                        return (
                          <Pressable
                            key={col.id}
                            onPress={() => handleSelectCollection(col.id)}
                          >
                            <Card
                              className={
                                active
                                  ? 'rounded-2xl bg-primary/15 border border-primary p-4'
                                  : 'rounded-2xl bg-card border border-border p-4'
                              }
                            >
                              <VStack space="sm">
                                <HStack className="items-center justify-between">
                                  <HStack space="sm" className="items-center">
                                    <Icon
                                      as={active ? CheckIcon : Database}
                                      size="sm"
                                      className={
                                        active ? 'text-primary' : 'text-info'
                                      }
                                    />
                                    <Heading
                                      size="md"
                                      bold
                                      className="text-foreground"
                                    >
                                      {col.name}
                                    </Heading>
                                  </HStack>
                                  <Badge
                                    variant="outline"
                                    className="rounded-md bg-background border-border"
                                  >
                                    <BadgeText className="text-muted-foreground font-mono">
                                      {col.recordsCount} rows
                                    </BadgeText>
                                  </Badge>
                                </HStack>

                                {col.description ? (
                                  <Text size="xs" className="text-muted-foreground">
                                    {col.description}
                                  </Text>
                                ) : null}

                                <HStack space="xs" className="flex-wrap">
                                  {col.fields.map((f) => (
                                    <FieldTypeBadge key={f.key} field={f} />
                                  ))}
                                </HStack>
                              </VStack>
                            </Card>
                          </Pressable>
                        );
                      })}
                    </VStack>
                  )}
                </VStack>
              ) : null}

              {/* STEP 2: Endpoint Identity */}
              {step === 2 ? (
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="lg">
                    <FormControl>
                      <FormControlLabel>
                        <FormControlLabelText>Endpoint Name</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="h-12 rounded-xl bg-background">
                        <InputSlot className="pl-1">
                          <InputIcon as={Braces} className="text-primary" />
                        </InputSlot>
                        <InputField
                          placeholder="e.g. Public Reading List"
                          value={name}
                          onChangeText={handleNameChange}
                        />
                      </Input>
                    </FormControl>

                    <FormControl>
                      <FormControlLabel>
                        <FormControlLabelText>URL Slug</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="h-12 rounded-xl bg-background">
                        <InputSlot className="pl-1">
                          <InputIcon as={Globe} className="text-info" />
                        </InputSlot>
                        <InputField
                          placeholder="reading-list"
                          value={slug}
                          onChangeText={handleSlugChange}
                          autoCapitalize="none"
                          autoCorrect={false}
                          className="font-mono"
                        />
                      </Input>
                      <FormControlHelper>
                        <FormControlHelperText>
                          Lowercase letters, numbers, and hyphens only.
                        </FormControlHelperText>
                      </FormControlHelper>
                    </FormControl>

                    <Box className="rounded-xl bg-background border border-border p-3.5">
                      <VStack space="xs">
                        <Text size="xs" bold className="text-muted-foreground">
                          CONSUMER ENDPOINT URL (READ-ONLY)
                        </Text>
                        <HStack space="sm" className="items-center">
                          <Badge className="rounded bg-success/15 border border-success/40">
                            <BadgeText className="text-success font-mono">
                              GET
                            </BadgeText>
                          </Badge>
                          <Text
                            size="xs"
                            bold
                            isTruncated
                            className="text-info font-mono flex-1"
                          >
                            {MOBILE_ENV.API_URL}/v1/data/{slug || 'your-slug'}
                          </Text>
                        </HStack>
                      </VStack>
                    </Box>

                    <Divider className="bg-border" />

                    <HStack className="items-center justify-between">
                      <VStack className="flex-1 pr-3">
                        <Text size="sm" bold className="text-foreground">
                          Endpoint Active
                        </Text>
                        <Text size="xs" className="text-muted-foreground">
                          When paused, consumer requests immediately receive 403
                          ENDPOINT_DISABLED.
                        </Text>
                      </VStack>
                      <Switch
                        value={isActive}
                        onValueChange={setIsActive}
                        accessibilityLabel="Enable endpoint"
                      />
                    </HStack>
                  </VStack>
                </Card>
              ) : null}

              {/* STEP 3: Field Projection */}
              {step === 3 ? (
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <HStack className="items-center justify-between flex-wrap gap-2">
                      <VStack>
                        <Heading size="md" bold className="text-foreground">
                          Projected Fields ({selectedFields.length}/
                          {collectionFields.length})
                        </Heading>
                        <Text size="xs" className="text-muted-foreground">
                          Only selected keys are serialized in GET responses.
                        </Text>
                      </VStack>

                      <HStack space="xs">
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() =>
                            setSelectedFields(collectionFields.map((f) => f.key))
                          }
                        >
                          <ButtonText>Select All</ButtonText>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onPress={() => {
                            const reqKeys = collectionFields
                              .filter((f) => f.required)
                              .map((f) => f.key);
                            if (reqKeys.length > 0) {
                              setSelectedFields(reqKeys);
                            }
                          }}
                        >
                          <ButtonText>Required Only</ButtonText>
                        </Button>
                      </HStack>
                    </HStack>

                    <VStack space="sm">
                      {collectionFields.map((field) => {
                        const exposed = selectedFields.includes(field.key);
                        return (
                          <Pressable
                            key={field.key}
                            onPress={() => toggleProjectedField(field.key)}
                          >
                            <Box
                              className={
                                exposed
                                  ? 'rounded-xl bg-primary/15 border border-primary p-3.5'
                                  : 'rounded-xl bg-background border border-border p-3.5'
                              }
                            >
                              <HStack className="items-center justify-between">
                                <HStack space="sm" className="items-center">
                                  <Icon
                                    as={exposed ? Eye : Lock}
                                    size="sm"
                                    className={
                                      exposed
                                        ? 'text-primary'
                                        : 'text-muted-foreground'
                                    }
                                  />
                                  <Text
                                    size="sm"
                                    bold
                                    className="text-foreground font-mono"
                                  >
                                    {field.key}
                                  </Text>
                                  <FieldTypeBadge field={field} />
                                </HStack>

                                <Badge
                                  className={
                                    exposed
                                      ? 'rounded bg-success/15 border border-success/40'
                                      : 'rounded bg-muted border border-border'
                                  }
                                >
                                  <BadgeText
                                    className={
                                      exposed
                                        ? 'text-success font-mono'
                                        : 'text-muted-foreground font-mono'
                                    }
                                  >
                                    {exposed ? 'EXPOSED' : 'PRIVATE'}
                                  </BadgeText>
                                </Badge>
                              </HStack>
                            </Box>
                          </Pressable>
                        );
                      })}
                    </VStack>

                    <Box className="rounded-xl bg-background border border-border p-3">
                      <HStack space="sm" className="items-center">
                        <Icon as={ShieldCheck} size="sm" className="text-success" />
                        <Text size="xs" className="text-muted-foreground flex-1">
                          {privateFieldsCount === 0
                            ? 'All collection fields are currently exposed.'
                            : `${privateFieldsCount} field(s) remain private in your vault and will never be returned or filterable unless whitelisted.`}
                        </Text>
                      </HStack>
                    </Box>
                  </VStack>
                </Card>
              ) : null}

              {/* STEP 4: Whitelisted Filter Rules */}
              {step === 4 ? (
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <VStack space="xs">
                      <Heading size="md" bold className="text-foreground">
                        Whitelisted Query Filters ({allowedFiltersList.length} fields)
                      </Heading>
                      <Text size="xs" className="text-muted-foreground">
                        Consumers can only filter by operators you explicitly enable
                        below. Any other filter triggers 400 INVALID_FILTER.
                      </Text>
                    </VStack>

                    <VStack space="md">
                      {collectionFields.map((field) => {
                        const supportedOps = ALLOWED_OPERATORS_BY_TYPE[field.type];
                        const enabledOps = filterMap[field.key] ?? [];

                        return (
                          <Box
                            key={field.key}
                            className="rounded-xl bg-background border border-border p-3.5"
                          >
                            <VStack space="sm">
                              <HStack className="items-center justify-between">
                                <HStack space="sm" className="items-center">
                                  <Icon
                                    as={SlidersHorizontal}
                                    size="xs"
                                    className="text-info"
                                  />
                                  <Text
                                    size="sm"
                                    bold
                                    className="text-foreground font-mono"
                                  >
                                    {field.key}
                                  </Text>
                                  <FieldTypeBadge field={field} />
                                </HStack>

                                {enabledOps.length > 0 ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onPress={() => {
                                      setFilterMap((prev) => {
                                        const next = { ...prev };
                                        delete next[field.key];
                                        return next;
                                      });
                                    }}
                                  >
                                    <ButtonText>Clear</ButtonText>
                                  </Button>
                                ) : null}
                              </HStack>

                              <HStack space="xs" className="flex-wrap">
                                {supportedOps.map((op) => {
                                  const isOn = enabledOps.includes(op);
                                  return (
                                    <Button
                                      key={op}
                                      size="sm"
                                      variant={isOn ? 'default' : 'outline'}
                                      onPress={() =>
                                        toggleFilterOperator(field.key, op)
                                      }
                                    >
                                      {isOn ? <ButtonIcon as={CheckIcon} /> : null}
                                      <ButtonText className="font-mono">
                                        {OPERATOR_LABELS[op].short}
                                      </ButtonText>
                                    </Button>
                                  );
                                })}
                              </HStack>
                            </VStack>
                          </Box>
                        );
                      })}
                    </VStack>
                  </VStack>
                </Card>
              ) : null}

              {/* STEP 5: Default Sort */}
              {step === 5 ? (
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <VStack space="xs">
                      <Heading size="md" bold className="text-foreground">
                        Default Sort Order
                      </Heading>
                      <Text size="xs" className="text-muted-foreground">
                        Choose the default ordering when consumers do not specify a
                        sort parameter.
                      </Text>
                    </VStack>

                    <VStack space="xs">
                      <Pressable onPress={() => setSortField(null)}>
                        <Box
                          className={
                            sortField === null
                              ? 'rounded-xl bg-primary/15 border border-primary p-3.5'
                              : 'rounded-xl bg-background border border-border p-3.5'
                          }
                        >
                          <HStack className="items-center justify-between">
                            <Text size="sm" bold className="text-foreground">
                              Newest Records First (createdAt DESC)
                            </Text>
                            {sortField === null ? (
                              <Icon
                                as={CheckIcon}
                                size="sm"
                                className="text-primary"
                              />
                            ) : null}
                          </HStack>
                        </Box>
                      </Pressable>

                      {sortableFields.map((field) => {
                        const active = sortField === field.key;
                        return (
                          <Pressable
                            key={field.key}
                            onPress={() => setSortField(field.key)}
                          >
                            <Box
                              className={
                                active
                                  ? 'rounded-xl bg-primary/15 border border-primary p-3.5'
                                  : 'rounded-xl bg-background border border-border p-3.5'
                              }
                            >
                              <HStack className="items-center justify-between">
                                <HStack space="sm" className="items-center">
                                  <Icon
                                    as={ArrowUpDown}
                                    size="xs"
                                    className="text-warning"
                                  />
                                  <Text
                                    size="sm"
                                    bold
                                    className="text-foreground font-mono"
                                  >
                                    {field.key}
                                  </Text>
                                  <FieldTypeBadge field={field} />
                                </HStack>
                                {active ? (
                                  <Icon
                                    as={CheckIcon}
                                    size="sm"
                                    className="text-primary"
                                  />
                                ) : null}
                              </HStack>
                            </Box>
                          </Pressable>
                        );
                      })}
                    </VStack>

                    {sortField ? (
                      <VStack space="xs">
                        <Text size="xs" bold className="text-muted-foreground">
                          SORT DIRECTION
                        </Text>
                        <HStack space="sm">
                          <Button
                            size="default"
                            className="flex-1"
                            variant={sortDirection === 'asc' ? 'default' : 'outline'}
                            onPress={() => setSortDirection('asc')}
                          >
                            <ButtonText className="font-mono">
                              ASC (Lowest / A → Z)
                            </ButtonText>
                          </Button>
                          <Button
                            size="default"
                            className="flex-1"
                            variant={
                              sortDirection === 'desc' ? 'default' : 'outline'
                            }
                            onPress={() => setSortDirection('desc')}
                          >
                            <ButtonText className="font-mono">
                              DESC (Highest / Z → A)
                            </ButtonText>
                          </Button>
                        </HStack>
                      </VStack>
                    ) : null}
                  </VStack>
                </Card>
              ) : null}

              {/* STEP 6: Live Server Preview & Publish */}
              {step === 6 ? (
                <VStack space="md">
                  <Card className="rounded-2xl bg-card border border-primary/30 p-5">
                    <VStack space="md">
                      <HStack className="items-center justify-between flex-wrap gap-2">
                        <HStack space="sm" className="items-center">
                          <Icon as={Sparkles} size="sm" className="text-primary" />
                          <Heading size="md" bold className="text-foreground">
                            Contract Summary
                          </Heading>
                        </HStack>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={previewMutation.isPending}
                          onPress={() => void runServerPreview()}
                        >
                          <ButtonIcon as={RefreshCw} />
                          <ButtonText>Refresh Live Data</ButtonText>
                        </Button>
                      </HStack>

                      <Box className="rounded-xl bg-background border border-border p-3.5">
                        <HStack space="sm" className="items-center">
                          <Badge className="rounded bg-success/15 border border-success/40">
                            <BadgeText className="text-success font-mono">
                              GET
                            </BadgeText>
                          </Badge>
                          <Text
                            size="xs"
                            bold
                            className="text-info font-mono flex-1"
                          >
                            /v1/data/{slug}
                          </Text>
                          <Badge
                            className={
                              isActive
                                ? 'rounded bg-success/15 border border-success/40'
                                : 'rounded bg-muted border border-border'
                            }
                          >
                            <BadgeText
                              className={
                                isActive
                                  ? 'text-success font-mono'
                                  : 'text-muted-foreground font-mono'
                              }
                            >
                              {isActive ? 'LIVE' : 'PAUSED'}
                            </BadgeText>
                          </Badge>
                        </HStack>
                      </Box>

                      <HStack space="md" className="flex-wrap">
                        <Text size="xs" className="text-muted-foreground">
                          Fields:{' '}
                          <Text size="xs" bold className="text-foreground font-mono">
                            {selectedFields.join(', ')}
                          </Text>
                        </Text>
                        <Text size="xs" className="text-muted-foreground">
                          Filters:{' '}
                          <Text size="xs" bold className="text-foreground font-mono">
                            {allowedFiltersList.length === 0
                              ? 'None'
                              : allowedFiltersList
                                  .map(
                                    (r) => `${r.field}[${r.operators.join('|')}]`,
                                  )
                                  .join(', ')}
                          </Text>
                        </Text>
                      </HStack>

                      <Divider className="bg-border" />

                      {/* Sample cURL */}
                      <VStack space="xs">
                        <HStack className="items-center justify-between">
                          <Text size="xs" bold className="text-muted-foreground">
                            CONSUMER CURL PREVIEW
                          </Text>
                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => void handleCopyCurl()}
                          >
                            <ButtonIcon as={copiedCurl ? CheckIcon : CopyIcon} />
                            <ButtonText>
                              {copiedCurl ? 'Copied!' : 'Copy cURL'}
                            </ButtonText>
                          </Button>
                        </HStack>
                        <Box className="rounded-xl bg-background border border-border p-3.5">
                          <Text
                            selectable
                            size="xs"
                            className="text-foreground font-mono"
                          >
                            {livePreview?.sampleCurl ??
                              `curl -s "${MOBILE_ENV.API_URL}/v1/data/${slug}" \\\n  -H "Authorization: Bearer hapi_<prefix>_<secret>"`}
                          </Text>
                        </Box>
                      </VStack>

                      {/* Live Projected PostgreSQL Output */}
                      <VStack space="xs">
                        <Text size="xs" bold className="text-success font-mono">
                          LIVE PROJECTED POSTGRESQL PAYLOAD
                        </Text>
                        {previewMutation.isPending ? (
                          <VStack className="items-center py-6">
                            <Spinner className="text-primary" />
                          </VStack>
                        ) : (
                          <Box className="rounded-xl bg-background border border-border p-3.5 max-h-72">
                            <ScrollView>
                              <Text
                                selectable
                                size="xs"
                                className="text-info font-mono"
                              >
                                {JSON.stringify(
                                  livePreview?.responsePayload ?? {
                                    data: [],
                                    meta: { total: 0, page: 1, limit: 5, totalPages: 1 },
                                  },
                                  null,
                                  2,
                                )}
                              </Text>
                            </ScrollView>
                          </Box>
                        )}
                      </VStack>
                    </VStack>
                  </Card>
                </VStack>
              ) : null}

              {/* Wizard Navigation Footer */}
              <HStack space="sm" className="justify-between pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={step === 1 || (isEditing && step === 2)}
                  onPress={() => goToStep((step - 1) as BuilderStep)}
                >
                  <ButtonIcon as={ArrowLeftIcon} />
                  <ButtonText>Back</ButtonText>
                </Button>

                {step < 6 ? (
                  <Button
                    size="lg"
                    disabled={step === 1 && !collectionId}
                    onPress={() => goToStep((step + 1) as BuilderStep)}
                  >
                    <ButtonText className="font-bold">Next Step</ButtonText>
                    <ButtonIcon as={ArrowRightIcon} />
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    disabled={isSaving}
                    onPress={() => void handleSaveEndpoint()}
                  >
                    {isSaving ? <ButtonSpinner /> : null}
                    <ButtonText className="font-bold">
                      {isEditing ? 'Save Endpoint Changes' : 'Publish Endpoint'}
                    </ButtonText>
                    {!isSaving ? <ButtonIcon as={CheckIcon} /> : null}
                  </Button>
                )}
              </HStack>
            </VStack>
          </ResponsiveContainer>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
