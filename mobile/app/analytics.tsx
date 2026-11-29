import { useRouter } from 'expo-router';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Braces,
  CheckCircle2,
  Clock,
  Gauge,
  RefreshCw,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { StatCard } from '@/components/StatCard';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { ArrowLeftIcon, ArrowRightIcon, Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { RefreshControl } from '@/components/ui/refresh-control';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useUsageAnalytics } from '@/hooks/useDashboardSummary';
import { useEndpointsList } from '@/hooks/useEndpoints';

const WINDOW_OPTIONS = [7, 14, 30, 90] as const;

export default function UsageAnalyticsScreen() {
  const router = useRouter();
  const [windowDays, setWindowDays] = useState<number>(30);
  const [selectedEndpointId, setSelectedEndpointId] = useState<string | undefined>(
    undefined,
  );

  const { data: endpoints } = useEndpointsList();
  const {
    data: report,
    isLoading,
    isRefetching,
    refetch,
  } = useUsageAnalytics(windowDays, selectedEndpointId);

  const maxDailyRequests = Math.max(
    1,
    ...(report?.dailySeries.map((d) => d.requests) ?? [1]),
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
              accessibilityLabel="Back"
            >
              <ButtonIcon as={ArrowLeftIcon} />
            </Button>
            <VStack className="flex-1">
              <Text size="xs" bold className="text-info font-mono">
                PLANE B OBSERVABILITY
              </Text>
              <Heading size="xl" bold isTruncated className="text-foreground">
                Usage Analytics
              </Heading>
            </VStack>
          </HStack>

          <Button
            size="icon"
            variant="outline"
            className="rounded-xl"
            onPress={() => void refetch()}
            accessibilityLabel="Refresh usage analytics"
          >
            <ButtonIcon as={RefreshCw} />
          </Button>
        </HStack>
      </ResponsiveContainer>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
          />
        }
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Time Window & Endpoint Scope Selectors */}
            <VStack space="sm">
              <HStack className="items-center justify-between flex-wrap gap-2">
                <HStack space="xs">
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
                </HStack>

                <HStack space="xs" className="flex-wrap">
                  <Button
                    size="sm"
                    variant={!selectedEndpointId ? 'secondary' : 'outline'}
                    onPress={() => setSelectedEndpointId(undefined)}
                  >
                    <ButtonText>All Endpoints</ButtonText>
                  </Button>
                  {(endpoints ?? []).map((ep) => (
                    <Button
                      key={ep.id}
                      size="sm"
                      variant={
                        selectedEndpointId === ep.id ? 'secondary' : 'outline'
                      }
                      onPress={() => setSelectedEndpointId(ep.id)}
                    >
                      <ButtonText className="font-mono">{ep.slug}</ButtonText>
                    </Button>
                  ))}
                </HStack>
              </HStack>
            </VStack>

            {isLoading || !report ? (
              <VStack className="items-center py-12">
                <Spinner size="large" className="text-primary" />
              </VStack>
            ) : (
              <>
                {/* 2x2 KPI Bento Grid */}
                <VStack space="md" className="w-full">
                  <HStack space="md" className="w-full">
                    <StatCard
                      label={`Total Calls (${windowDays}d)`}
                      subtitle={`${report.totals.successCount} succeeded`}
                      value={report.totals.totalRequests}
                      icon={Activity}
                      tone="primary"
                    />
                    <StatCard
                      label="Success Rate"
                      subtitle={`${report.totals.clientErrorCount} 4xx · ${report.totals.serverErrorCount} 5xx`}
                      value={`${report.totals.successRatePct}%`}
                      icon={CheckCircle2}
                      tone="success"
                    />
                  </HStack>

                  <HStack space="md" className="w-full">
                    <StatCard
                      label="Avg Latency"
                      subtitle="Mean execution time"
                      value={`${report.totals.avgLatencyMs}ms`}
                      icon={Clock}
                      tone="info"
                    />
                    <StatCard
                      label="P95 Latency"
                      subtitle="95th percentile tail"
                      value={`${report.totals.p95LatencyMs}ms`}
                      icon={Gauge}
                      tone="warning"
                    />
                  </HStack>
                </VStack>

                {/* Daily Traffic Distribution Card */}
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <HStack space="sm" className="items-center justify-between">
                      <HStack space="sm" className="items-center">
                        <Icon as={BarChart3} size="sm" className="text-primary" />
                        <Heading size="md" bold className="text-foreground">
                          Daily Request Volume
                        </Heading>
                      </HStack>
                      <Text size="xs" className="text-muted-foreground">
                        Last {report.dailySeries.length} days
                      </Text>
                    </HStack>

                    <VStack space="xs">
                      {report.dailySeries.slice(-7).map((point) => {
                        const pct = Math.max(
                          point.requests > 0 ? 8 : 2,
                          Math.round((point.requests / maxDailyRequests) * 100),
                        );
                        return (
                          <HStack
                            key={point.date}
                            space="md"
                            className="items-center py-1"
                          >
                            <Text
                              size="xs"
                              className="text-muted-foreground font-mono w-20"
                            >
                              {point.date.slice(5)}
                            </Text>

                            <Box className="flex-1 h-3 rounded-full bg-background border border-border overflow-hidden flex-row">
                              <Box
                                className={
                                  point.errors > 0
                                    ? 'h-full rounded-full bg-warning'
                                    : 'h-full rounded-full bg-primary'
                                }
                                style={{ width: `${pct}%` }}
                              />
                            </Box>

                            <Text
                              size="xs"
                              bold
                              className="text-foreground font-mono w-24 text-right"
                            >
                              {point.requests} ({point.avgLatencyMs}ms)
                            </Text>
                          </HStack>
                        );
                      })}
                    </VStack>
                  </VStack>
                </Card>

                {/* Top Endpoints Leaderboard */}
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <HStack space="sm" className="items-center">
                      <Icon as={Braces} size="sm" className="text-success" />
                      <Heading size="md" bold className="text-foreground">
                        Endpoint Traffic Breakdown
                      </Heading>
                    </HStack>

                    {report.topEndpoints.length === 0 ? (
                      <Text size="xs" className="text-muted-foreground">
                        No custom endpoints published yet.
                      </Text>
                    ) : (
                      <VStack space="sm">
                        {report.topEndpoints.map((ep) => (
                          <Pressable
                            key={ep.endpointId}
                            onPress={() =>
                              router.push(`/endpoints/${ep.endpointId}`)
                            }
                          >
                            <HStack className="items-center justify-between rounded-xl bg-background border border-border px-3.5 py-3">
                              <VStack className="flex-1 pr-2">
                                <Text
                                  size="sm"
                                  bold
                                  className="text-foreground"
                                >
                                  {ep.name}
                                </Text>
                                <Text
                                  size="xs"
                                  className="text-info font-mono"
                                >
                                  GET {ep.path}
                                </Text>
                              </VStack>

                              <HStack space="md" className="items-center">
                                <VStack className="items-end">
                                  <Text
                                    size="xs"
                                    bold
                                    className="text-foreground font-mono"
                                  >
                                    {ep.requestsCount} reqs
                                  </Text>
                                  <Text
                                    size="2xs"
                                    className="text-muted-foreground font-mono"
                                  >
                                    {ep.avgLatencyMs}ms avg · {ep.errorCount} err
                                  </Text>
                                </VStack>
                                <Icon
                                  as={ArrowRightIcon}
                                  size="sm"
                                  className="text-muted-foreground"
                                />
                              </HStack>
                            </HStack>
                          </Pressable>
                        ))}
                      </VStack>
                    )}
                  </VStack>
                </Card>

                {/* Error Code Breakdown */}
                {report.errorBreakdown.length > 0 ? (
                  <Card className="rounded-2xl bg-card border border-warning/40 p-5">
                    <VStack space="md">
                      <HStack space="sm" className="items-center">
                        <Icon
                          as={AlertTriangle}
                          size="sm"
                          className="text-warning"
                        />
                        <Heading size="md" bold className="text-foreground">
                          Rejected Request Breakdown
                        </Heading>
                      </HStack>

                      <HStack space="sm" className="flex-wrap">
                        {report.errorBreakdown.map((item) => (
                          <Badge
                            key={item.errorCode}
                            className="rounded-md bg-destructive/15 border border-destructive/40 px-3 py-1.5"
                          >
                            <BadgeText className="text-destructive font-mono">
                              {item.errorCode}: {item.count}
                            </BadgeText>
                          </Badge>
                        ))}
                      </HStack>
                    </VStack>
                  </Card>
                ) : null}

                {/* Recent Plane B Execution Stream */}
                <Card className="rounded-2xl bg-card border border-border p-5">
                  <VStack space="md">
                    <Heading size="md" bold className="text-foreground">
                      Recent Execution Stream ({report.recentLogs.length})
                    </Heading>

                    {report.recentLogs.length === 0 ? (
                      <Text size="xs" className="text-muted-foreground">
                        No consumer API calls recorded in this window.
                      </Text>
                    ) : (
                      <VStack space="xs">
                        {report.recentLogs.map((log) => {
                          const ok = log.status >= 200 && log.status < 300;
                          return (
                            <HStack
                              key={log.id}
                              className="items-center justify-between rounded-xl bg-background border border-border px-3 py-2.5"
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
                                    GET /v1/data/{log.endpointSlug}
                                  </Text>
                                  <Text size="2xs" className="text-muted-foreground">
                                    {log.tokenPrefix
                                      ? `${log.tokenPrefix}…`
                                      : 'No token'}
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
                                  })}
                                </Text>
                              </VStack>
                            </HStack>
                          );
                        })}
                      </VStack>
                    )}
                  </VStack>
                </Card>
              </>
            )}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
