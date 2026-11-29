import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Activity,
  ArrowUpDown,
  Braces,
  Database,
  Eye,
  KeyRound,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Terminal,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform } from 'react-native';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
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
  ArrowLeftIcon,
  ArrowRightIcon,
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
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import {
  useDeleteEndpoint,
  useEndpointDetail,
  useEndpointLogs,
  useEndpointPreview,
  useUpdateEndpoint,
} from '@/hooks/useEndpoints';

type InspectorTab = 'contract' | 'preview' | 'logs';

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

export default function EndpointDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const endpointId = typeof id === 'string' ? id : '';

  const [activeTab, setActiveTab] = useState<InspectorTab>('contract');
  const [logsPage, setLogsPage] = useState(1);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'url' | 'curl' | null>(null);

  const {
    data: endpoint,
    isLoading,
    isRefetching,
    refetch: refetchDetail,
  } = useEndpointDetail(endpointId);

  const {
    data: preview,
    isLoading: loadingPreview,
    refetch: refetchPreview,
  } = useEndpointPreview(endpointId, 1, 5);

  const {
    data: logsResult,
    isLoading: loadingLogs,
    refetch: refetchLogs,
  } = useEndpointLogs(endpointId, logsPage, 20);

  const updateMutation = useUpdateEndpoint();
  const deleteMutation = useDeleteEndpoint();

  if (isLoading || !endpoint) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Spinner size="large" className="text-primary" />
      </SafeAreaView>
    );
  }

  const fullUrl = `${MOBILE_ENV.API_URL}${endpoint.path}`;
  const curlSnippet =
    preview?.sampleCurl ??
    `curl -s "${fullUrl}" \\\n  -H "Authorization: Bearer hapi_<prefix>_<secret>"`;

  const handleCopy = async (kind: 'url' | 'curl', text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(endpoint.id);
      setConfirmDeleteOpen(false);
      router.replace('/(tabs)/endpoints');
    } catch {
      setConfirmDeleteOpen(false);
    }
  };

  const logs = logsResult?.data ?? [];
  const logsMeta = logsResult?.meta;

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
              accessibilityLabel="Back to endpoints"
            >
              <ButtonIcon as={ArrowLeftIcon} />
            </Button>
            <VStack className="flex-1">
              <Text size="xs" bold className="text-primary font-mono">
                ENDPOINT INSPECTOR
              </Text>
              <Heading size="xl" bold isTruncated className="text-foreground">
                {endpoint.name}
              </Heading>
            </VStack>
          </HStack>

          <HStack space="xs">
            <Button
              size="icon"
              variant="secondary"
              className="rounded-xl"
              onPress={() => router.push(`/endpoints/builder?id=${endpoint.id}`)}
              accessibilityLabel="Edit endpoint configuration"
            >
              <ButtonIcon as={Settings2} />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="rounded-xl border-destructive/40"
              onPress={() => setConfirmDeleteOpen(true)}
              accessibilityLabel="Delete endpoint"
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
              void refetchDetail();
              void refetchPreview();
              void refetchLogs();
            }}
          />
        }
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Endpoint Route & Status Hero Card */}
            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                <HStack className="items-center justify-between flex-wrap gap-3">
                  <HStack space="sm" className="items-center">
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
                        {endpoint.isActive ? 'LIVE · PLANE B' : 'PAUSED · 403'}
                      </BadgeText>
                    </Badge>

                    <Button
                      size="sm"
                      variant="ghost"
                      onPress={() =>
                        router.push(`/collections/${endpoint.collectionId}`)
                      }
                    >
                      <ButtonIcon as={Database} />
                      <ButtonText>{endpoint.collectionName}</ButtonText>
                      <ButtonIcon as={ArrowRightIcon} />
                    </Button>
                  </HStack>

                  <HStack space="sm" className="items-center">
                    <Text size="xs" className="text-muted-foreground">
                      Active
                    </Text>
                    <Switch
                      size="sm"
                      value={endpoint.isActive}
                      disabled={updateMutation.isPending}
                      onValueChange={(nextVal) => {
                        updateMutation.mutate({
                          id: endpoint.id,
                          input: { isActive: nextVal },
                        });
                      }}
                      accessibilityLabel="Toggle endpoint active state"
                    />
                  </HStack>
                </HStack>

                {/* Full Route URL Box */}
                <Box className="rounded-xl bg-background border border-border p-3.5">
                  <HStack space="sm" className="items-center">
                    <Badge className="rounded bg-success/15 border border-success/40">
                      <BadgeText className="text-success font-mono">GET</BadgeText>
                    </Badge>
                    <Text
                      selectable
                      size="xs"
                      bold
                      isTruncated
                      className="text-info font-mono flex-1"
                    >
                      {fullUrl}
                    </Text>
                  </HStack>
                </Box>

                {/* Action Strip */}
                <HStack space="sm" className="flex-wrap">
                  <Button
                    size="sm"
                    onPress={() => void handleCopy('url', fullUrl)}
                  >
                    <ButtonIcon as={copiedKey === 'url' ? CheckIcon : CopyIcon} />
                    <ButtonText className="font-bold">
                      {copiedKey === 'url' ? 'Copied URL!' : 'Copy URL'}
                    </ButtonText>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => void handleCopy('curl', curlSnippet)}
                  >
                    <ButtonIcon as={copiedKey === 'curl' ? CheckIcon : CopyIcon} />
                    <ButtonText>
                      {copiedKey === 'curl' ? 'Copied cURL!' : 'Copy cURL'}
                    </ButtonText>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() =>
                      router.push(`/endpoints/tokens?endpointId=${endpoint.id}`)
                    }
                  >
                    <ButtonIcon as={KeyRound} />
                    <ButtonText className="font-bold">
                      Tokens ({endpoint.activeTokensCount})
                    </ButtonText>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() =>
                      router.push(`/(tabs)/playground?slug=${endpoint.slug}`)
                    }
                  >
                    <ButtonIcon as={Terminal} />
                    <ButtonText>Open in Playground</ButtonText>
                  </Button>
                </HStack>
              </VStack>
            </Card>

            {/* Inspector Tab Selector */}
            <HStack space="xs" className="flex-wrap">
              <Button
                size="sm"
                variant={activeTab === 'contract' ? 'default' : 'outline'}
                onPress={() => setActiveTab('contract')}
              >
                <ButtonIcon as={Braces} />
                <ButtonText>Contract</ButtonText>
              </Button>
              <Button
                size="sm"
                variant={activeTab === 'preview' ? 'default' : 'outline'}
                onPress={() => setActiveTab('preview')}
              >
                <ButtonIcon as={Eye} />
                <ButtonText>Live Preview</ButtonText>
              </Button>
              <Button
                size="sm"
                variant={activeTab === 'logs' ? 'default' : 'outline'}
                onPress={() => setActiveTab('logs')}
              >
                <ButtonIcon as={Activity} />
                <ButtonText>
                  Request Logs ({logsMeta?.total ?? endpoint.requestLogsCount})
                </ButtonText>
              </Button>
            </HStack>

            {/* TAB 1: Contract */}
            {activeTab === 'contract' ? (
              <VStack space="md">
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    {/* Projected Fields */}
                    <VStack space="xs">
                      <HStack space="xs" className="items-center">
                        <Icon as={Eye} size="sm" className="text-primary" />
                        <Heading size="sm" bold className="text-foreground">
                          Projected Fields ({endpoint.selectedFields.length}/
                          {endpoint.collectionFields.length})
                        </Heading>
                      </HStack>
                      <HStack space="xs" className="flex-wrap pt-1">
                        {endpoint.selectedFields.map((fieldKey) => (
                          <Badge
                            key={fieldKey}
                            variant="outline"
                            className="rounded-md bg-background border-primary/40"
                          >
                            <BadgeText className="text-foreground font-mono normal-case">
                              {fieldKey}
                            </BadgeText>
                          </Badge>
                        ))}
                      </HStack>
                    </VStack>

                    <Divider className="bg-border" />

                    {/* Whitelisted Filters */}
                    <VStack space="xs">
                      <HStack space="xs" className="items-center">
                        <Icon
                          as={SlidersHorizontal}
                          size="sm"
                          className="text-info"
                        />
                        <Heading size="sm" bold className="text-foreground">
                          Whitelisted Filter Rules ({endpoint.allowedFilters.length})
                        </Heading>
                      </HStack>

                      {endpoint.allowedFilters.length === 0 ? (
                        <Text size="xs" className="text-muted-foreground">
                          No query filters enabled. Consumers can paginate with
                          ?page=1&limit=20 only.
                        </Text>
                      ) : (
                        <VStack space="xs" className="pt-1">
                          {endpoint.allowedFilters.map((rule) => (
                            <HStack
                              key={rule.field}
                              className="items-center justify-between rounded-xl bg-background border border-border px-3 py-2"
                            >
                              <Text
                                size="xs"
                                bold
                                className="text-foreground font-mono"
                              >
                                {rule.field}
                              </Text>
                              <HStack space="xs" className="flex-wrap">
                                {rule.operators.map((op) => (
                                  <Badge
                                    key={op}
                                    className="rounded bg-info/15 border border-info/40"
                                  >
                                    <BadgeText className="text-info font-mono normal-case">
                                      {op}
                                    </BadgeText>
                                  </Badge>
                                ))}
                              </HStack>
                            </HStack>
                          ))}
                        </VStack>
                      )}
                    </VStack>

                    <Divider className="bg-border" />

                    {/* Sort Order */}
                    <HStack className="items-center justify-between">
                      <HStack space="xs" className="items-center">
                        <Icon as={ArrowUpDown} size="sm" className="text-warning" />
                        <Heading size="sm" bold className="text-foreground">
                          Default Sort
                        </Heading>
                      </HStack>
                      <Badge
                        variant="outline"
                        className="rounded-md bg-background border-border"
                      >
                        <BadgeText className="text-foreground font-mono normal-case">
                          {endpoint.sort
                            ? `${endpoint.sort.field} ${endpoint.sort.direction.toUpperCase()}`
                            : 'createdAt DESC'}
                        </BadgeText>
                      </Badge>
                    </HStack>

                    {/* Example Queries */}
                    {preview?.queryExamples && preview.queryExamples.length > 0 ? (
                      <>
                        <Divider className="bg-border" />
                        <VStack space="xs">
                          <Text size="xs" bold className="text-muted-foreground">
                            EXAMPLE CONSUMER QUERIES
                          </Text>
                          {preview.queryExamples.map((ex) => (
                            <Box
                              key={ex}
                              className="rounded-xl bg-background border border-border px-3 py-2"
                            >
                              <Text
                                selectable
                                size="xs"
                                className="text-info font-mono"
                              >
                                GET {ex}
                              </Text>
                            </Box>
                          ))}
                        </VStack>
                      </>
                    ) : null}
                  </VStack>
                </Card>

                {/* Scoped API Tokens Summary Card */}
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <HStack className="items-center justify-between flex-wrap gap-3">
                    <HStack space="md" className="items-center flex-1">
                      <Box className="h-10 w-10 rounded-xl bg-warning/15 border border-warning/40 items-center justify-center">
                        <Icon as={KeyRound} size="sm" className="text-warning" />
                      </Box>
                      <VStack className="flex-1">
                        <Heading size="sm" bold className="text-foreground">
                          Scoped Consumer Tokens ({endpoint.activeTokensCount} active)
                        </Heading>
                        <Text size="xs" className="text-muted-foreground">
                          Plane B SHA-256 hashed hapi_ tokens scoped exclusively to{' '}
                          {endpoint.path}.
                        </Text>
                      </VStack>
                    </HStack>

                    <Button
                      size="sm"
                      onPress={() =>
                        router.push(`/endpoints/tokens?endpointId=${endpoint.id}`)
                      }
                    >
                      <ButtonIcon as={KeyRound} />
                      <ButtonText className="font-bold">Manage Tokens</ButtonText>
                    </Button>
                  </HStack>
                </Card>
              </VStack>
            ) : null}

            {/* TAB 2: Live Response Preview */}
            {activeTab === 'preview' ? (
              <Card className="rounded-2xl bg-card border border-border p-5">
                <VStack space="md">
                  <HStack className="items-center justify-between">
                    <VStack>
                      <Heading size="sm" bold className="text-foreground">
                        Live Projected Consumer Payload
                      </Heading>
                      <Text size="xs" className="text-muted-foreground">
                        Real PostgreSQL records filtered down to your whitelisted
                        fields
                      </Text>
                    </VStack>

                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => void refetchPreview()}
                    >
                      <ButtonIcon as={RefreshCw} />
                      <ButtonText>Refresh</ButtonText>
                    </Button>
                  </HStack>

                  {loadingPreview ? (
                    <VStack className="items-center py-8">
                      <Spinner size="large" className="text-primary" />
                    </VStack>
                  ) : (
                    <Box className="rounded-xl bg-background border border-border p-4">
                      <Text selectable size="xs" className="text-info font-mono">
                        {JSON.stringify(preview?.responsePayload ?? {}, null, 2)}
                      </Text>
                    </Box>
                  )}
                </VStack>
              </Card>
            ) : null}

            {/* TAB 3: Request Logs */}
            {activeTab === 'logs' ? (
              <Card className="rounded-2xl bg-card border border-border p-5">
                <VStack space="md">
                  <HStack className="items-center justify-between">
                    <Heading size="sm" bold className="text-foreground">
                      Plane B Execution Logs ({logsMeta?.total ?? 0})
                    </Heading>
                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() => void refetchLogs()}
                    >
                      <ButtonIcon as={RefreshCw} />
                      <ButtonText>Refresh</ButtonText>
                    </Button>
                  </HStack>

                  {loadingLogs ? (
                    <VStack className="items-center py-8">
                      <Spinner size="large" className="text-primary" />
                    </VStack>
                  ) : logs.length === 0 ? (
                    <VStack space="xs" className="items-center py-8">
                      <Text size="sm" bold className="text-foreground">
                        No consumer requests recorded yet
                      </Text>
                      <Text size="xs" className="text-muted-foreground text-center">
                        Every GET {endpoint.path} execution will stream status codes,
                        latency, and redacted token prefixes here.
                      </Text>
                    </VStack>
                  ) : (
                    <VStack space="sm">
                      {logs.map((log) => {
                        const ok = log.status >= 200 && log.status < 300;
                        return (
                          <HStack
                            key={log.id}
                            space="md"
                            className="items-center justify-between rounded-xl bg-background border border-border px-3.5 py-2.5"
                          >
                            <HStack space="sm" className="items-center flex-1">
                              <Badge
                                className={
                                  ok
                                    ? 'rounded bg-success/15 border border-success/40'
                                    : 'rounded bg-destructive/15 border border-destructive/40'
                                }
                              >
                                <BadgeText
                                  className={
                                    ok
                                      ? 'text-success font-mono'
                                      : 'text-destructive font-mono'
                                  }
                                >
                                  {log.status}
                                </BadgeText>
                              </Badge>

                              <VStack className="flex-1">
                                <Text
                                  size="xs"
                                  bold
                                  className="text-foreground font-mono"
                                >
                                  GET {endpoint.path}
                                </Text>
                                <Text size="2xs" className="text-muted-foreground">
                                  {log.token
                                    ? `Token ${log.token.prefix}… (${log.token.name})`
                                    : 'Unauthenticated'}
                                  {log.errorCode ? ` · ${log.errorCode}` : ''}
                                </Text>
                              </VStack>
                            </HStack>

                            <VStack className="items-end">
                              <Text size="xs" bold className="text-info font-mono">
                                {log.latencyMs}ms
                              </Text>
                              <Text size="2xs" className="text-muted-foreground">
                                {new Date(log.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                })}
                              </Text>
                            </VStack>
                          </HStack>
                        );
                      })}

                      {logsMeta && logsMeta.totalPages > 1 ? (
                        <HStack className="items-center justify-end gap-2 pt-2">
                          <Button
                            size="icon"
                            variant="outline"
                            disabled={logsPage <= 1}
                            onPress={() => setLogsPage((p) => Math.max(1, p - 1))}
                          >
                            <ButtonIcon as={ChevronLeftIcon} />
                          </Button>
                          <Text size="xs" className="text-muted-foreground font-mono">
                            {logsMeta.page}/{logsMeta.totalPages}
                          </Text>
                          <Button
                            size="icon"
                            variant="outline"
                            disabled={logsPage >= logsMeta.totalPages}
                            onPress={() => setLogsPage((p) => p + 1)}
                          >
                            <ButtonIcon as={ChevronRightIcon} />
                          </Button>
                        </HStack>
                      ) : null}
                    </VStack>
                  )}
                </VStack>
              </Card>
            ) : null}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        size="sm"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Delete Endpoint?
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            <Text size="sm" className="text-muted-foreground">
              Deleting {endpoint.name} ({endpoint.path}) permanently revokes all its
              scoped API tokens and deletes its request logs. Your underlying{' '}
              {endpoint.collectionName} records stay untouched.
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onPress={() => setConfirmDeleteOpen(false)}>
              <ButtonText>Cancel</ButtonText>
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onPress={() => void handleDelete()}
            >
              {deleteMutation.isPending ? <ButtonSpinner /> : null}
              <ButtonText>Delete Endpoint</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
