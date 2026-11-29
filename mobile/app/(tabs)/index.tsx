import { useRouter } from 'expo-router';
import {
  Activity,
  Braces,
  Database,
  FileJson2,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform } from 'react-native';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { StatCard } from '@/components/StatCard';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import { Badge, BadgeIcon, BadgeText } from '@/components/ui/badge';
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
import { Pressable } from '@/components/ui/pressable';
import { RefreshControl } from '@/components/ui/refresh-control';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import { useCollectionsList } from '@/hooks/useCollections';
import { useDashboardSummary } from '@/hooks/useDashboardSummary';
import { useAuthStore } from '@/store/auth.store';
import type { RecentActivityItem } from '@/types/api';

type PipelineStage = 'schema' | 'records' | 'api';
const WINDOW_OPTIONS = [7, 14, 30, 90] as const;

async function copyTextToClipboard(text: string): Promise<boolean> {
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

function ActivityRow({ item }: { readonly item: RecentActivityItem }) {
  const isSuccess = item.status !== null && item.status >= 200 && item.status < 300;

  return (
    <HStack space="md" className="items-center py-3 border-b border-border/60">
      <Badge
        className={
          item.status === null
            ? 'rounded-md bg-primary/15 border border-primary/40'
            : isSuccess
              ? 'rounded-md bg-success/15 border border-success/40'
              : 'rounded-md bg-destructive/15 border border-destructive/40'
        }
      >
        <BadgeText
          className={
            item.status === null
              ? 'text-primary font-mono'
              : isSuccess
                ? 'text-success font-mono'
                : 'text-destructive font-mono'
          }
        >
          {item.status ?? 'EVT'}
        </BadgeText>
      </Badge>

      <VStack className="flex-1">
        <Text size="sm" bold isTruncated className="text-foreground font-mono">
          {item.title}
        </Text>
        <Text size="xs" isTruncated className="text-muted-foreground">
          {item.subtitle}
        </Text>
      </VStack>

      <VStack className="items-end">
        {item.latencyMs !== null ? (
          <Text size="xs" bold className="text-info font-mono">
            {item.latencyMs}ms
          </Text>
        ) : null}
        <Text size="2xs" className="text-muted-foreground">
          {new Date(item.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </VStack>
    </HStack>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [windowDays, setWindowDays] = useState<number>(30);
  const [activeStage, setActiveStage] = useState<PipelineStage>('schema');
  const [copiedCurl, setCopiedCurl] = useState(false);

  const { data, isLoading, isRefetching, isError, error, refetch } =
    useDashboardSummary(windowDays);
  const { data: collections } = useCollectionsList();

  const firstName =
    user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Builder';

  const collectionsCount = data?.collectionsCount ?? 0;
  const recordsCount = data?.recordsCount ?? 0;
  const endpointsCount = data?.activeEndpointsCount ?? 0;
  const requestsCount = data?.totalRequestsCount ?? 0;

  const sampleCurl = `curl -s "${MOBILE_ENV.API_URL}/v1/data/reading-list" -H "Authorization: Bearer hapi_prefix_secret"`;

  const handleCopyCurl = async () => {
    const ok = await copyTextToClipboard(sampleCurl);
    if (ok) {
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pt-4 pb-10"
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
            <HStack className="items-center justify-between">
              <VStack space="xs" className="flex-1 pr-3">
                <Text size="xs" bold className="text-primary font-mono">
                  HUMANAPI CONTROL PLANE
                </Text>
                <Heading size="2xl" bold className="text-foreground">
                  Welcome, {firstName}
                </Heading>
              </VStack>

              <HStack space="sm" className="items-center">
                <Badge
                  variant="outline"
                  className="rounded-full px-3 py-1.5 bg-card border-border gap-1.5"
                >
                  <BadgeIcon as={ShieldCheck} className="text-success" />
                  <BadgeText className="text-info font-mono">PLANE A</BadgeText>
                </Badge>

                <Button
                  size="icon"
                  variant="outline"
                  className="rounded-full"
                  onPress={() => void refetch()}
                  accessibilityLabel="Refresh dashboard metrics"
                >
                  <ButtonIcon as={RefreshCw} />
                </Button>
              </HStack>
            </HStack>

            {isError ? (
              <Alert
                variant="default"
                className="rounded-2xl border-warning/50 bg-warning/10"
              >
                <AlertIcon as={AlertCircleIcon} className="text-warning" />
                <AlertText className="text-foreground flex-1">
                  {error instanceof Error
                    ? error.message
                    : 'Ensure `npm run dev:backend` is running.'}
                </AlertText>
              </Alert>
            ) : null}

            {/* Interactive 3-Stage Gateway Card */}
            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                <HStack className="items-start justify-between">
                  <VStack space="xs" className="flex-1 pr-3">
                    <Heading size="lg" bold className="text-foreground">
                      Interactive API Pipeline
                    </Heading>
                    <Text size="sm" className="text-muted-foreground">
                      Tap any stage below to inspect your live workspace state.
                    </Text>
                  </VStack>
                  <Box className="h-11 w-11 rounded-2xl bg-primary/15 border border-primary/40 items-center justify-center">
                    <Icon as={Braces} size="md" className="text-primary" />
                  </Box>
                </HStack>

                {/* Interactive Stage Selector Tabs (Never Truncated) */}
                <HStack space="sm" className="w-full">
                  <Pressable
                    onPress={() => setActiveStage('schema')}
                    className="flex-1"
                  >
                    <Box
                      className={
                        activeStage === 'schema'
                          ? 'rounded-xl bg-primary/20 border border-primary p-2.5 items-center'
                          : 'rounded-xl bg-background border border-border p-2.5 items-center data-[hover=true]:border-primary/40'
                      }
                    >
                      <HStack space="xs" className="items-center">
                        <Icon
                          as={collectionsCount > 0 ? CheckIcon : Database}
                          size="xs"
                          className={
                            collectionsCount > 0 ? 'text-success' : 'text-primary'
                          }
                        />
                        <Text size="xs" bold className="text-foreground">
                          1. Schema
                        </Text>
                      </HStack>
                    </Box>
                  </Pressable>

                  <Pressable
                    onPress={() => setActiveStage('records')}
                    className="flex-1"
                  >
                    <Box
                      className={
                        activeStage === 'records'
                          ? 'rounded-xl bg-primary/20 border border-primary p-2.5 items-center'
                          : 'rounded-xl bg-background border border-border p-2.5 items-center data-[hover=true]:border-primary/40'
                      }
                    >
                      <HStack space="xs" className="items-center">
                        <Icon
                          as={recordsCount > 0 ? CheckIcon : FileJson2}
                          size="xs"
                          className={
                            recordsCount > 0 ? 'text-success' : 'text-info'
                          }
                        />
                        <Text size="xs" bold className="text-foreground">
                          2. Records
                        </Text>
                      </HStack>
                    </Box>
                  </Pressable>

                  <Pressable
                    onPress={() => setActiveStage('api')}
                    className="flex-1"
                  >
                    <Box
                      className={
                        activeStage === 'api'
                          ? 'rounded-xl bg-primary/20 border border-primary p-2.5 items-center'
                          : 'rounded-xl bg-background border border-border p-2.5 items-center data-[hover=true]:border-primary/40'
                      }
                    >
                      <HStack space="xs" className="items-center">
                        <Icon
                          as={endpointsCount > 0 ? CheckIcon : Terminal}
                          size="xs"
                          className={
                            endpointsCount > 0 ? 'text-success' : 'text-warning'
                          }
                        />
                        <Text size="xs" bold className="text-foreground">
                          3. API
                        </Text>
                      </HStack>
                    </Box>
                  </Pressable>
                </HStack>

                {/* Interactive Stage Drawer */}
                <Box className="rounded-xl bg-background border border-border p-4">
                  {activeStage === 'schema' ? (
                    <VStack space="sm">
                      <HStack className="items-center justify-between">
                        <Text size="xs" bold className="text-primary font-mono">
                          STAGE 1 · TYPED COLLECTIONS ({collectionsCount})
                        </Text>
                        <Button
                          size="sm"
                          onPress={() => router.push('/collections/editor')}
                        >
                          <ButtonIcon as={AddIcon} />
                          <ButtonText>New Collection</ButtonText>
                        </Button>
                      </HStack>

                      {collections && collections.length > 0 ? (
                        <HStack space="sm" className="flex-wrap pt-1">
                          {collections.slice(0, 4).map((col) => (
                            <Button
                              key={col.id}
                              size="sm"
                              variant="secondary"
                              onPress={() => router.push(`/collections/${col.id}`)}
                            >
                              <ButtonIcon as={Database} />
                              <ButtonText>
                                {col.name} ({col.recordsCount})
                              </ButtonText>
                              <ButtonIcon as={ArrowRightIcon} />
                            </Button>
                          ))}
                        </HStack>
                      ) : (
                        <Text size="xs" className="text-muted-foreground">
                          No collections yet. Tap New Collection to define your first
                          JSONB schema.
                        </Text>
                      )}
                    </VStack>
                  ) : activeStage === 'records' ? (
                    <VStack space="sm">
                      <HStack className="items-center justify-between">
                        <Text size="xs" bold className="text-info font-mono">
                          STAGE 2 · VALIDATED DOCUMENTS ({recordsCount})
                        </Text>
                        <Button
                          size="sm"
                          variant="outline"
                          onPress={() => router.push('/(tabs)/collections')}
                        >
                          <ButtonText>Manage Records</ButtonText>
                          <ButtonIcon as={ArrowRightIcon} />
                        </Button>
                      </HStack>
                      <Text size="xs" className="text-muted-foreground">
                        Every write and bulk JSON import is validated against string,
                        number, boolean, date, and json field rules and indexed with
                        PostgreSQL GIN.
                      </Text>
                    </VStack>
                  ) : (
                    <VStack space="sm">
                      <HStack className="items-center justify-between flex-wrap gap-2">
                        <Text size="xs" bold className="text-success font-mono">
                          STAGE 3 · PUBLIC DATA ROUTE ({endpointsCount} ACTIVE)
                        </Text>
                        <HStack space="xs">
                          <Button
                            size="sm"
                            onPress={() => router.push('/endpoints/builder')}
                          >
                            <ButtonIcon as={AddIcon} />
                            <ButtonText>Build API</ButtonText>
                          </Button>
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
                      </HStack>
                      <Text size="xs" className="text-info font-mono">
                        {sampleCurl}
                      </Text>
                    </VStack>
                  )}
                </Box>

                {/* Primary Quick Actions */}
                <HStack space="sm" className="flex-wrap">
                  <Button
                    size="default"
                    onPress={() => router.push('/collections/editor')}
                  >
                    <ButtonIcon as={AddIcon} />
                    <ButtonText className="font-bold">New Collection</ButtonText>
                  </Button>
                  <Button
                    size="default"
                    variant="secondary"
                    onPress={() => router.push('/(tabs)/endpoints')}
                  >
                    <ButtonIcon as={Braces} />
                    <ButtonText>API Builder</ButtonText>
                  </Button>
                  <Button
                    size="default"
                    variant="outline"
                    onPress={() => router.push('/(tabs)/playground')}
                  >
                    <ButtonIcon as={Terminal} />
                    <ButtonText>Playground</ButtonText>
                  </Button>
                </HStack>
              </VStack>
            </Card>

            {/* Full-Width 2x2 Bento Stat Grid */}
            <VStack space="md" className="w-full">
              <HStack space="md" className="w-full">
                <StatCard
                  label="Collections"
                  subtitle="Typed JSONB + GIN"
                  value={isLoading ? '—' : collectionsCount}
                  icon={Database}
                  tone="primary"
                  onPress={() => router.push('/(tabs)/collections')}
                />
                <StatCard
                  label="Data Records"
                  subtitle="Schema-validated rows"
                  value={isLoading ? '—' : recordsCount}
                  icon={FileJson2}
                  tone="info"
                  onPress={() => router.push('/(tabs)/collections')}
                />
              </HStack>

              <HStack space="md" className="w-full">
                <StatCard
                  label="Active Endpoints"
                  subtitle="GET /v1/data/:slug"
                  value={isLoading ? '—' : endpointsCount}
                  icon={Braces}
                  tone="success"
                  onPress={() => router.push('/(tabs)/endpoints')}
                />
                <StatCard
                  label={`Requests (${windowDays}d)`}
                  subtitle="Scoped hapi_ traffic"
                  value={isLoading ? '—' : requestsCount}
                  icon={Activity}
                  tone="warning"
                  onPress={() => router.push('/analytics')}
                />
              </HStack>
            </VStack>

            {/* Interactive Telemetry Section with Live Window Selector */}
            <VStack space="md">
              <HStack className="items-center justify-between flex-wrap gap-2">
                <VStack>
                  <Heading size="md" bold className="text-foreground">
                    Live Consumer Telemetry
                  </Heading>
                  <Text size="xs" className="text-muted-foreground">
                    Plane B executions (Bearer tokens redacted)
                  </Text>
                </VStack>

                <HStack space="xs" className="items-center flex-wrap">
                  {WINDOW_OPTIONS.map((days) => (
                    <Button
                      key={days}
                      size="sm"
                      variant={windowDays === days ? 'default' : 'outline'}
                      onPress={() => setWindowDays(days)}
                    >
                      <ButtonText>{days}d</ButtonText>
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => router.push('/analytics')}
                  >
                    <ButtonText>Analytics →</ButtonText>
                  </Button>
                </HStack>
              </HStack>

              <Card className="rounded-2xl bg-card border border-border p-5">
                {isLoading ? (
                  <VStack space="sm" className="items-center py-6">
                    <Spinner className="text-primary" />
                    <Text size="sm" className="text-muted-foreground">
                      Syncing request telemetry...
                    </Text>
                  </VStack>
                ) : data?.recentActivity && data.recentActivity.length > 0 ? (
                  <VStack>
                    {data.recentActivity.map((item) => (
                      <ActivityRow key={item.id} item={item} />
                    ))}
                  </VStack>
                ) : (
                  <VStack space="md" className="items-center py-4">
                    <Box className="rounded-xl bg-background border border-border px-4 py-2.5">
                      <HStack space="sm" className="items-center">
                        <Badge className="rounded bg-success/15 border border-success/40">
                          <BadgeText className="text-success font-mono">200</BadgeText>
                        </Badge>
                        <Text size="xs" className="text-foreground font-mono">
                          GET /v1/data/reading-list
                        </Text>
                        <Text size="xs" bold className="text-info font-mono">
                          14ms
                        </Text>
                      </HStack>
                    </Box>

                    <VStack space="xs" className="items-center max-w-md">
                      <Heading size="sm" bold className="text-foreground">
                        No consumer traffic in the last {windowDays} days
                      </Heading>
                      <Text size="xs" className="text-muted-foreground text-center">
                        Publish a collection endpoint and send a request from the
                        Playground to stream live status codes and latency here.
                      </Text>
                    </VStack>

                    <Divider className="bg-border" />

                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => router.push('/(tabs)/playground')}
                    >
                      <ButtonIcon as={Terminal} />
                      <ButtonText>Open Testing Playground</ButtonText>
                    </Button>
                  </VStack>
                )}
              </Card>
            </VStack>
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
