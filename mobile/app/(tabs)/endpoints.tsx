import { useRouter } from 'expo-router';
import {
  Activity,
  ArrowUpDown,
  Braces,
  Database,
  Eye,
  KeyRound,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AddIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { RefreshControl } from '@/components/ui/refresh-control';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import { useCollectionsList } from '@/hooks/useCollections';
import { useEndpointsList, useUpdateEndpoint } from '@/hooks/useEndpoints';
import type { CustomEndpointItem } from '@/types/api';

type StatusFilter = 'all' | 'active' | 'paused';

async function copyToClipboard(text: string): Promise<boolean> {
  if (
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    navigator.clipboard
  ) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  return false;
}

function EndpointCard({
  endpoint,
  isToggling,
  onToggleActive,
  onInspect,
  onManageTokens,
  onEdit,
  onPlayground,
}: {
  readonly endpoint: CustomEndpointItem;
  readonly isToggling: boolean;
  readonly onToggleActive: (nextValue: boolean) => void;
  readonly onInspect: () => void;
  readonly onManageTokens: () => void;
  readonly onEdit: () => void;
  readonly onPlayground: () => void;
}) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const fullUrl = `${MOBILE_ENV.API_URL}${endpoint.path}`;

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(fullUrl);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  return (
    <Card
      className={
        endpoint.isActive
          ? 'rounded-2xl bg-card border border-primary/30 p-5'
          : 'rounded-2xl bg-card border border-border p-5'
      }
    >
      <VStack space="md">
        {/* Title & Live Active Toggle */}
        <HStack className="items-start justify-between gap-3">
          <Pressable onPress={onInspect} className="flex-1">
            <VStack space="xs">
              <HStack space="sm" className="items-center flex-wrap">
                <Heading size="md" bold className="text-foreground">
                  {endpoint.name}
                </Heading>
                <Badge
                  className={
                    endpoint.isActive
                      ? 'rounded-md bg-success/15 border border-success/40'
                      : 'rounded-md bg-muted border border-border'
                  }
                >
                  <BadgeText
                    className={
                      endpoint.isActive
                        ? 'text-success font-mono'
                        : 'text-muted-foreground font-mono'
                    }
                  >
                    {endpoint.isActive ? 'LIVE' : 'PAUSED'}
                  </BadgeText>
                </Badge>
              </HStack>

              <HStack space="xs" className="items-center">
                <Icon as={Database} size="xs" className="text-primary" />
                <Text size="xs" className="text-muted-foreground">
                  Source:{' '}
                </Text>
                <Text size="xs" bold className="text-foreground">
                  {endpoint.collectionName}
                </Text>
              </HStack>
            </VStack>
          </Pressable>

          <HStack space="sm" className="items-center">
            <Switch
              size="sm"
              value={endpoint.isActive}
              disabled={isToggling}
              onValueChange={onToggleActive}
              accessibilityLabel={`Toggle ${endpoint.name} active state`}
            />
          </HStack>
        </HStack>

        {/* Monospace Route Bar */}
        <HStack
          space="sm"
          className="items-center rounded-xl bg-background border border-border px-3 py-2.5"
        >
          <Badge className="rounded bg-success/15 border border-success/40">
            <BadgeText className="text-success font-mono">GET</BadgeText>
          </Badge>
          <Text
            size="xs"
            bold
            isTruncated
            className="text-info font-mono flex-1"
          >
            {endpoint.path}
          </Text>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => void handleCopyUrl()}
            accessibilityLabel="Copy endpoint URL"
          >
            <ButtonIcon as={copiedUrl ? CheckIcon : CopyIcon} />
            <ButtonText>{copiedUrl ? 'Copied' : 'Copy'}</ButtonText>
          </Button>
        </HStack>

        {/* Projected Fields & Contract Summary */}
        <VStack space="xs">
          <HStack className="items-center justify-between flex-wrap gap-2">
            <HStack space="xs" className="items-center">
              <Icon as={Eye} size="xs" className="text-primary" />
              <Text size="xs" className="text-muted-foreground">
                Projected fields ({endpoint.selectedFields.length}/
                {endpoint.collectionFields.length})
              </Text>
            </HStack>

            <HStack space="md" className="items-center">
              <HStack space="xs" className="items-center">
                <Icon as={SlidersHorizontal} size="xs" className="text-info" />
                <Text size="xs" className="text-muted-foreground font-mono">
                  {endpoint.allowedFilters.length} filters
                </Text>
              </HStack>

              {endpoint.sort ? (
                <HStack space="xs" className="items-center">
                  <Icon as={ArrowUpDown} size="xs" className="text-warning" />
                  <Text size="xs" className="text-muted-foreground font-mono">
                    {endpoint.sort.field} {endpoint.sort.direction.toUpperCase()}
                  </Text>
                </HStack>
              ) : null}
            </HStack>
          </HStack>

          <HStack space="xs" className="flex-wrap pt-1">
            {endpoint.selectedFields.slice(0, 6).map((field) => (
              <Badge
                key={field}
                variant="outline"
                className="rounded-md bg-background border-border"
              >
                <BadgeText className="text-foreground font-mono normal-case">
                  {field}
                </BadgeText>
              </Badge>
            ))}
            {endpoint.selectedFields.length > 6 ? (
              <Badge variant="outline" className="rounded-md bg-background border-border">
                <BadgeText className="text-muted-foreground font-mono normal-case">
                  +{endpoint.selectedFields.length - 6} more
                </BadgeText>
              </Badge>
            ) : null}
          </HStack>
        </VStack>

        <Divider className="bg-border" />

        {/* Telemetry Counters + Actions */}
        <HStack className="items-center justify-between flex-wrap gap-2">
          <HStack space="md" className="items-center">
            <HStack space="xs" className="items-center">
              <Icon as={KeyRound} size="xs" className="text-warning" />
              <Text size="xs" className="text-muted-foreground font-mono">
                {endpoint.activeTokensCount} tokens
              </Text>
            </HStack>
            <HStack space="xs" className="items-center">
              <Icon as={Activity} size="xs" className="text-success" />
              <Text size="xs" className="text-muted-foreground font-mono">
                {endpoint.requestLogsCount} calls
              </Text>
            </HStack>
          </HStack>

          <HStack space="xs" className="flex-wrap">
            <Button size="sm" variant="outline" onPress={onManageTokens}>
              <ButtonIcon as={KeyRound} />
              <ButtonText>Tokens</ButtonText>
            </Button>
            <Button size="sm" variant="outline" onPress={onPlayground}>
              <ButtonIcon as={Terminal} />
              <ButtonText>Test</ButtonText>
            </Button>
            <Button size="sm" variant="secondary" onPress={onEdit}>
              <ButtonIcon as={Settings2} />
              <ButtonText>Edit</ButtonText>
            </Button>
            <Button size="sm" onPress={onInspect}>
              <ButtonText className="font-bold">Inspect</ButtonText>
              <ButtonIcon as={ArrowRightIcon} />
            </Button>
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}

export default function EndpointsHubScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const {
    data: endpoints,
    isLoading,
    isRefetching,
    isError,
    error,
    refetch,
  } = useEndpointsList();
  const { data: collections } = useCollectionsList();
  const updateEndpointMutation = useUpdateEndpoint();

  const filteredEndpoints = useMemo(() => {
    const list = endpoints ?? [];
    const trimmed = searchQuery.trim().toLowerCase();

    return list.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'paused' && item.isActive) return false;

      if (!trimmed) return true;
      return (
        item.name.toLowerCase().includes(trimmed) ||
        item.slug.toLowerCase().includes(trimmed) ||
        item.collectionName.toLowerCase().includes(trimmed)
      );
    });
  }, [endpoints, searchQuery, statusFilter]);

  const totalCount = endpoints?.length ?? 0;
  const activeCount = endpoints?.filter((e) => e.isActive).length ?? 0;
  const hasCollections = (collections?.length ?? 0) > 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pt-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
          />
        }
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Header */}
            <HStack className="items-start justify-between flex-wrap gap-3">
              <VStack space="xs" className="flex-1">
                <HStack space="sm" className="items-center">
                  <Text size="xs" bold className="text-primary font-mono">
                    PLANE B PUBLISHER
                  </Text>
                  <Badge className="rounded-md bg-primary/15 border border-primary/40">
                    <BadgeText className="text-primary font-mono">
                      {activeCount}/{totalCount} LIVE
                    </BadgeText>
                  </Badge>
                </HStack>
                <Heading size="2xl" bold className="text-foreground">
                  Custom API Endpoints
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  Expose read-only field projections with whitelisted JSONB filters
                </Text>
              </VStack>

              <HStack space="sm" className="items-center">
                <Button
                  size="icon"
                  variant="outline"
                  className="rounded-xl"
                  onPress={() => void refetch()}
                  accessibilityLabel="Refresh endpoints"
                >
                  <ButtonIcon as={RefreshCw} />
                </Button>
                <Button
                  size="default"
                  onPress={() =>
                    hasCollections
                      ? router.push('/endpoints/builder')
                      : router.push('/collections/editor')
                  }
                >
                  <ButtonIcon as={AddIcon} />
                  <ButtonText className="font-bold">
                    {hasCollections ? 'Build Endpoint' : 'Create Collection First'}
                  </ButtonText>
                </Button>
              </HStack>
            </HStack>

            {isError ? (
              <Alert
                variant="destructive"
                className="rounded-2xl border-destructive/50 bg-destructive/10"
              >
                <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                <AlertText className="text-destructive flex-1">
                  {error instanceof Error
                    ? error.message
                    : 'Failed to load custom endpoints.'}
                </AlertText>
              </Alert>
            ) : null}

            {/* Search & Status Filters */}
            {totalCount > 0 ? (
              <VStack space="sm">
                <Input className="h-11 rounded-xl bg-card border-border">
                  <InputSlot className="pl-1">
                    <InputIcon as={Search} className="text-muted-foreground" />
                  </InputSlot>
                  <InputField
                    placeholder="Search by endpoint name, slug, or collection..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoCapitalize="none"
                  />
                </Input>

                <HStack space="xs" className="flex-wrap">
                  {(
                    [
                      { key: 'all', label: `All (${totalCount})` },
                      { key: 'active', label: `Live (${activeCount})` },
                      {
                        key: 'paused',
                        label: `Paused (${totalCount - activeCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <Button
                      key={tab.key}
                      size="sm"
                      variant={statusFilter === tab.key ? 'default' : 'outline'}
                      onPress={() => setStatusFilter(tab.key)}
                    >
                      <ButtonText>{tab.label}</ButtonText>
                    </Button>
                  ))}
                </HStack>
              </VStack>
            ) : null}

            {/* Endpoints List */}
            {isLoading ? (
              <VStack space="sm" className="items-center py-12">
                <Spinner size="large" className="text-primary" />
                <Text size="sm" className="text-muted-foreground">
                  Loading published endpoints...
                </Text>
              </VStack>
            ) : totalCount === 0 ? (
              <Card className="rounded-2xl bg-card border border-primary/30 p-8 items-center">
                <VStack space="md" className="items-center max-w-md">
                  <Box className="h-14 w-14 rounded-2xl bg-primary/15 border border-primary/40 items-center justify-center">
                    <Icon as={Braces} size="xl" className="text-primary" />
                  </Box>
                  <Heading size="lg" bold className="text-foreground text-center">
                    Publish your first personal REST API
                  </Heading>
                  <Text size="sm" className="text-muted-foreground text-center">
                    {hasCollections
                      ? 'Pick a collection, choose exact fields to project, whitelist query operators, preview the live JSON payload, and publish in 60 seconds.'
                      : 'Create a typed collection first, add records, and then expose whitelisted fields as a read-only GET endpoint.'}
                  </Text>
                  <Button
                    size="lg"
                    onPress={() =>
                      hasCollections
                        ? router.push('/endpoints/builder')
                        : router.push('/collections/editor')
                    }
                  >
                    <ButtonIcon as={AddIcon} />
                    <ButtonText className="font-bold">
                      {hasCollections ? 'Launch API Builder' : 'New Collection'}
                    </ButtonText>
                  </Button>
                </VStack>
              </Card>
            ) : filteredEndpoints.length === 0 ? (
              <Card className="rounded-2xl bg-card border border-border p-6 items-center">
                <Text size="sm" className="text-muted-foreground">
                  No endpoints match your current search or status filter.
                </Text>
              </Card>
            ) : (
              <VStack space="md">
                {filteredEndpoints.map((ep) => (
                  <EndpointCard
                    key={ep.id}
                    endpoint={ep}
                    isToggling={updateEndpointMutation.isPending}
                    onToggleActive={(nextValue) => {
                      updateEndpointMutation.mutate({
                        id: ep.id,
                        input: { isActive: nextValue },
                      });
                    }}
                    onInspect={() => router.push(`/endpoints/${ep.id}`)}
                    onManageTokens={() =>
                      router.push(`/endpoints/tokens?endpointId=${ep.id}`)
                    }
                    onEdit={() => router.push(`/endpoints/builder?id=${ep.id}`)}
                    onPlayground={() =>
                      router.push(`/(tabs)/playground?slug=${ep.slug}`)
                    }
                  />
                ))}
              </VStack>
            )}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
