import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Braces,
  FileCode2,
  KeyRound,
  ListFilter,
  Play,
  SlidersHorizontal,
  Terminal,
  Zap,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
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
  AddIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import { useEndpointsList } from '@/hooks/useEndpoints';
import type { CustomEndpointItem, FilterOperator } from '@/types/api';

interface ActiveFilterChip {
  id: string;
  field: string;
  operator: FilterOperator;
  value: string;
}

interface PlaygroundRunResult {
  id: string;
  url: string;
  status: number;
  latencyMs: number;
  sizeBytes: number;
  body: string;
  headers: Array<{ key: string; value: string }>;
  ranAt: string;
}

type OutputTab = 'body' | 'headers' | 'curl';

const LIMIT_PRESETS = [5, 20, 50, 100] as const;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function PlaygroundInteractiveScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useLocalSearchParams<{ slug?: string; token?: string }>();

  const { data: endpoints } = useEndpointsList();

  const [targetPath, setTargetPath] = useState('/health');
  const [bearerToken, setBearerToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [customHeaderKey, setCustomHeaderKey] = useState('');
  const [customHeaderValue, setCustomHeaderValue] = useState('');
  const [showComposer, setShowComposer] = useState(true);

  // Interactive Query Composer state
  const [subsetFields, setSubsetFields] = useState<string[]>([]);
  const [filterDraftField, setFilterDraftField] = useState<string>('');
  const [filterDraftOp, setFilterDraftOp] = useState<FilterOperator>('eq');
  const [filterDraftValue, setFilterDraftValue] = useState('');
  const [activeFilters, setActiveFilters] = useState<ActiveFilterChip[]>([]);
  const [sortSpec, setSortSpec] = useState<string>('');
  const [limitVal, setLimitVal] = useState<number>(20);

  const [sending, setSending] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [outputTab, setOutputTab] = useState<OutputTab>('body');
  const [history, setHistory] = useState<PlaygroundRunResult[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  // Sync incoming navigation params (`?slug=...&token=...`)
  useEffect(() => {
    if (typeof searchParams.slug === 'string' && searchParams.slug.length > 0) {
      setTargetPath(`/v1/data/${searchParams.slug}`);
      setActiveFilters([]);
      setSubsetFields([]);
      setSortSpec('');
    }
    if (typeof searchParams.token === 'string' && searchParams.token.length > 0) {
      setBearerToken(searchParams.token);
    }
  }, [searchParams.slug, searchParams.token]);

  // Match active custom endpoint from base path
  const basePathOnly = useMemo(() => {
    const clean = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    return clean.split('?')[0] ?? clean;
  }, [targetPath]);

  const matchedEndpoint: CustomEndpointItem | null = useMemo(() => {
    if (!endpoints) return null;
    return endpoints.find((ep) => ep.path === basePathOnly) ?? null;
  }, [endpoints, basePathOnly]);

  // Keep draft filter field/operator valid for matched endpoint
  useEffect(() => {
    if (!matchedEndpoint) return;
    const firstRule = matchedEndpoint.allowedFilters[0];
    if (firstRule) {
      setFilterDraftField(firstRule.field);
      setFilterDraftOp(firstRule.operators[0] ?? 'eq');
    } else {
      setFilterDraftField('');
    }
  }, [matchedEndpoint]);

  const rebuildTargetPathFromComposer = (
    ep: CustomEndpointItem,
    nextFields: string[],
    nextFilters: ActiveFilterChip[],
    nextSort: string,
    nextLimit: number,
  ) => {
    const parts: string[] = [];
    if (nextFields.length > 0 && nextFields.length < ep.selectedFields.length) {
      parts.push(`fields=${nextFields.join(',')}`);
    }
    for (const f of nextFilters) {
      parts.push(
        `${encodeURIComponent(f.field)}[${encodeURIComponent(f.operator)}]=${encodeURIComponent(f.value)}`,
      );
    }
    if (nextSort) {
      parts.push(`sort=${encodeURIComponent(nextSort)}`);
    }
    if (nextLimit !== 20) {
      parts.push(`limit=${nextLimit}`);
    }
    setTargetPath(parts.length > 0 ? `${ep.path}?${parts.join('&')}` : ep.path);
  };

  const handleSelectEndpointPreset = (ep: CustomEndpointItem) => {
    setSubsetFields([]);
    setActiveFilters([]);
    setSortSpec('');
    setLimitVal(20);
    setTargetPath(ep.path);
  };

  const handleAddFilterChip = () => {
    if (!matchedEndpoint || !filterDraftField || !filterDraftValue.trim()) {
      return;
    }
    const chip: ActiveFilterChip = {
      id: `${filterDraftField}-${filterDraftOp}-${Date.now()}`,
      field: filterDraftField,
      operator: filterDraftOp,
      value: filterDraftValue.trim(),
    };
    const next = [...activeFilters, chip];
    setActiveFilters(next);
    setFilterDraftValue('');
    rebuildTargetPathFromComposer(
      matchedEndpoint,
      subsetFields,
      next,
      sortSpec,
      limitVal,
    );
  };

  const handleRemoveFilterChip = (chipId: string) => {
    if (!matchedEndpoint) return;
    const next = activeFilters.filter((c) => c.id !== chipId);
    setActiveFilters(next);
    rebuildTargetPathFromComposer(
      matchedEndpoint,
      subsetFields,
      next,
      sortSpec,
      limitVal,
    );
  };

  const handleToggleSubsetField = (fieldKey: string) => {
    if (!matchedEndpoint) return;
    const next = subsetFields.includes(fieldKey)
      ? subsetFields.filter((f) => f !== fieldKey)
      : [...subsetFields, fieldKey];
    setSubsetFields(next);
    rebuildTargetPathFromComposer(
      matchedEndpoint,
      next,
      activeFilters,
      sortSpec,
      limitVal,
    );
  };

  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  const fullUrl = `${MOBILE_ENV.API_URL}${normalizedPath}`;

  const curlSnippet = useMemo(() => {
    const lines = [`curl -i "${fullUrl}"`];
    lines.push('  -H "Accept: application/json"');
    if (bearerToken.trim()) {
      lines.push(`  -H "Authorization: Bearer ${bearerToken.trim()}"`);
    }
    if (customHeaderKey.trim() && customHeaderValue.trim()) {
      lines.push(
        `  -H "${customHeaderKey.trim()}: ${customHeaderValue.trim()}"`,
      );
    }
    return lines.join(' \\\n');
  }, [fullUrl, bearerToken, customHeaderKey, customHeaderValue]);

  const handleSendRequest = async () => {
    setSending(true);
    const start = Date.now();
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (bearerToken.trim()) {
        headers['Authorization'] = `Bearer ${bearerToken.trim()}`;
      }
      if (customHeaderKey.trim() && customHeaderValue.trim()) {
        headers[customHeaderKey.trim()] = customHeaderValue.trim();
      }

      const res = await fetch(fullUrl, { method: 'GET', headers });
      const elapsed = Date.now() - start;
      const rawText = await res.text();
      let pretty = rawText;
      try {
        pretty = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Non-JSON body
      }

      const resHeaders: Array<{ key: string; value: string }> = [];
      res.headers.forEach((value, key) => {
        resHeaders.push({ key, value });
      });

      const entry: PlaygroundRunResult = {
        id: `run-${Date.now()}`,
        url: normalizedPath,
        status: res.status,
        latencyMs: elapsed,
        sizeBytes: rawText.length,
        body: pretty,
        headers: resHeaders,
        ranAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };

      setHistory((prev) => [entry, ...prev.slice(0, 4)]);
      setSelectedRunId(entry.id);

      // Refresh owner telemetry if a Plane B route was called
      if (normalizedPath.startsWith('/v1/data/')) {
        void queryClient.invalidateQueries({ queryKey: ['analytics'] });
        void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      }
    } catch (err) {
      const errBody = JSON.stringify(
        {
          error: {
            code: 'NETWORK_ERROR',
            message:
              err instanceof Error
                ? err.message
                : `Could not reach ${MOBILE_ENV.API_URL}`,
          },
        },
        null,
        2,
      );
      const entry: PlaygroundRunResult = {
        id: `run-${Date.now()}`,
        url: normalizedPath,
        status: 0,
        latencyMs: Date.now() - start,
        sizeBytes: errBody.length,
        body: errBody,
        headers: [],
        ranAt: new Date().toLocaleTimeString(),
      };
      setHistory((prev) => [entry, ...prev.slice(0, 4)]);
      setSelectedRunId(entry.id);
    } finally {
      setSending(false);
    }
  };

  const handleCopyCurl = async () => {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard
    ) {
      await navigator.clipboard.writeText(curlSnippet);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    }
  };

  const activeRun =
    history.find((item) => item.id === selectedRunId) ?? history[0] ?? null;

  const selectedRuleForDraft = matchedEndpoint?.allowedFilters.find(
    (r) => r.field === filterDraftField,
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pt-4 pb-12"
        keyboardShouldPersistTaps="handled"
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Header */}
            <HStack className="items-start justify-between flex-wrap gap-3">
              <VStack space="xs" className="flex-1">
                <Text size="xs" bold className="text-primary font-mono">
                  LIVE PLANE B API CONSOLE
                </Text>
                <Heading size="2xl" bold className="text-foreground">
                  Testing Playground
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  Compose whitelisted filters, attach scoped hapi_ headers, and
                  inspect live latency & JSON payloads
                </Text>
              </VStack>

              <Button
                size="sm"
                variant="secondary"
                onPress={() =>
                  router.push(
                    matchedEndpoint
                      ? `/endpoints/tokens?endpointId=${matchedEndpoint.id}`
                      : '/endpoints/tokens',
                  )
                }
              >
                <ButtonIcon as={KeyRound} />
                <ButtonText className="font-bold">Token Vault</ButtonText>
              </Button>
            </HStack>

            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                {/* Live Endpoint Picker Pills */}
                <VStack space="xs">
                  <Text size="xs" bold className="text-muted-foreground font-mono">
                    SELECT ENDPOINT TARGET
                  </Text>
                  <HStack space="xs" className="flex-wrap">
                    <Button
                      size="sm"
                      variant={basePathOnly === '/health' ? 'default' : 'outline'}
                      onPress={() => setTargetPath('/health')}
                    >
                      <ButtonIcon as={Zap} />
                      <ButtonText className="font-mono">GET /health</ButtonText>
                    </Button>

                    {(endpoints ?? []).map((ep) => (
                      <Button
                        key={ep.id}
                        size="sm"
                        variant={
                          basePathOnly === ep.path ? 'default' : 'outline'
                        }
                        onPress={() => handleSelectEndpointPreset(ep)}
                      >
                        <ButtonIcon as={Braces} />
                        <ButtonText className="font-mono">
                          GET {ep.path}
                        </ButtonText>
                      </Button>
                    ))}
                  </HStack>
                </VStack>

                {/* Request URL Input */}
                <VStack space="xs">
                  <HStack className="items-center justify-between">
                    <Text size="xs" bold className="text-muted-foreground font-mono">
                      REQUEST PATH & QUERY ({MOBILE_ENV.API_URL})
                    </Text>
                    {matchedEndpoint ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onPress={() => setShowComposer((prev) => !prev)}
                      >
                        <ButtonIcon as={SlidersHorizontal} />
                        <ButtonText>
                          {showComposer ? 'Hide Query Builder' : 'Query Builder'}
                        </ButtonText>
                      </Button>
                    ) : null}
                  </HStack>
                  <Input className="h-12 rounded-xl bg-background">
                    <InputSlot className="pl-1">
                      <InputIcon as={Terminal} className="text-primary" />
                    </InputSlot>
                    <InputField
                      value={targetPath}
                      onChangeText={setTargetPath}
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="font-mono"
                      placeholder="/v1/data/reading-list?rating[gte]=4.5"
                    />
                  </Input>
                </VStack>

                {/* Interactive Query Composer for Selected Custom Endpoint */}
                {matchedEndpoint && showComposer ? (
                  <Box className="rounded-xl bg-background border border-border p-4">
                    <VStack space="md">
                      {/* Field Subsetting */}
                      <VStack space="xs">
                        <Text
                          size="xs"
                          bold
                          className="text-muted-foreground font-mono"
                        >
                          FIELD SUBSET (?fields=... · optional)
                        </Text>
                        <HStack space="xs" className="flex-wrap">
                          {matchedEndpoint.selectedFields.map((f) => {
                            const active = subsetFields.includes(f);
                            return (
                              <Button
                                key={f}
                                size="sm"
                                variant={active ? 'secondary' : 'outline'}
                                onPress={() => handleToggleSubsetField(f)}
                              >
                                {active ? <ButtonIcon as={CheckIcon} /> : null}
                                <ButtonText className="font-mono">{f}</ButtonText>
                              </Button>
                            );
                          })}
                        </HStack>
                      </VStack>

                      {/* Whitelisted Filter Builder */}
                      {matchedEndpoint.allowedFilters.length > 0 ? (
                        <VStack space="xs">
                          <HStack space="xs" className="items-center">
                            <Icon
                              as={ListFilter}
                              size="xs"
                              className="text-info"
                            />
                            <Text
                              size="xs"
                              bold
                              className="text-muted-foreground font-mono"
                            >
                              WHITELISTED FILTERS
                            </Text>
                          </HStack>

                          <HStack space="xs" className="flex-wrap">
                            {matchedEndpoint.allowedFilters.map((rule) => (
                              <Button
                                key={rule.field}
                                size="sm"
                                variant={
                                  filterDraftField === rule.field
                                    ? 'default'
                                    : 'outline'
                                }
                                onPress={() => {
                                  setFilterDraftField(rule.field);
                                  setFilterDraftOp(rule.operators[0] ?? 'eq');
                                }}
                              >
                                <ButtonText className="font-mono">
                                  {rule.field}
                                </ButtonText>
                              </Button>
                            ))}
                          </HStack>

                          {selectedRuleForDraft ? (
                            <HStack space="xs" className="flex-wrap items-center">
                              {selectedRuleForDraft.operators.map((op) => (
                                <Button
                                  key={op}
                                  size="sm"
                                  variant={
                                    filterDraftOp === op ? 'secondary' : 'outline'
                                  }
                                  onPress={() => setFilterDraftOp(op)}
                                >
                                  <ButtonText className="font-mono">
                                    [{op}]
                                  </ButtonText>
                                </Button>
                              ))}
                            </HStack>
                          ) : null}

                          <HStack space="xs" className="items-center">
                            <Input className="flex-1 h-10 rounded-xl bg-card">
                              <InputField
                                value={filterDraftValue}
                                onChangeText={setFilterDraftValue}
                                placeholder="Filter value (e.g. true, 4.5, Kleppmann)"
                                autoCapitalize="none"
                                className="font-mono text-xs"
                              />
                            </Input>
                            <Button
                              size="sm"
                              onPress={handleAddFilterChip}
                              disabled={!filterDraftValue.trim()}
                            >
                              <ButtonIcon as={AddIcon} />
                              <ButtonText>Add</ButtonText>
                            </Button>
                          </HStack>

                          {activeFilters.length > 0 ? (
                            <HStack space="xs" className="flex-wrap pt-1">
                              {activeFilters.map((chip) => (
                                <Button
                                  key={chip.id}
                                  size="sm"
                                  variant="secondary"
                                  onPress={() => handleRemoveFilterChip(chip.id)}
                                >
                                  <ButtonText className="font-mono">
                                    {chip.field}[{chip.operator}]={chip.value}
                                  </ButtonText>
                                  <ButtonIcon as={CloseIcon} />
                                </Button>
                              ))}
                            </HStack>
                          ) : null}
                        </VStack>
                      ) : null}

                      {/* Sort & Limit */}
                      <HStack className="items-center justify-between flex-wrap gap-2">
                        <HStack space="xs" className="items-center flex-wrap">
                          <Text
                            size="xs"
                            bold
                            className="text-muted-foreground font-mono"
                          >
                            LIMIT:
                          </Text>
                          {LIMIT_PRESETS.map((lim) => (
                            <Button
                              key={lim}
                              size="sm"
                              variant={limitVal === lim ? 'default' : 'outline'}
                              onPress={() => {
                                setLimitVal(lim);
                                rebuildTargetPathFromComposer(
                                  matchedEndpoint,
                                  subsetFields,
                                  activeFilters,
                                  sortSpec,
                                  lim,
                                );
                              }}
                            >
                              <ButtonText className="font-mono">{lim}</ButtonText>
                            </Button>
                          ))}
                        </HStack>

                        {matchedEndpoint.selectedFields.length > 0 ? (
                          <HStack space="xs" className="items-center flex-wrap">
                            <Text
                              size="xs"
                              bold
                              className="text-muted-foreground font-mono"
                            >
                              SORT:
                            </Text>
                            <Button
                              size="sm"
                              variant={!sortSpec ? 'default' : 'outline'}
                              onPress={() => {
                                setSortSpec('');
                                rebuildTargetPathFromComposer(
                                  matchedEndpoint,
                                  subsetFields,
                                  activeFilters,
                                  '',
                                  limitVal,
                                );
                              }}
                            >
                              <ButtonText>Default</ButtonText>
                            </Button>
                            {matchedEndpoint.selectedFields
                              .slice(0, 3)
                              .map((f) => {
                                const descVal = `-${f}`;
                                return (
                                  <Button
                                    key={f}
                                    size="sm"
                                    variant={
                                      sortSpec === descVal ? 'secondary' : 'outline'
                                    }
                                    onPress={() => {
                                      setSortSpec(descVal);
                                      rebuildTargetPathFromComposer(
                                        matchedEndpoint,
                                        subsetFields,
                                        activeFilters,
                                        descVal,
                                        limitVal,
                                      );
                                    }}
                                  >
                                    <ButtonText className="font-mono">
                                      -{f}
                                    </ButtonText>
                                  </Button>
                                );
                              })}
                          </HStack>
                        ) : null}
                      </HStack>
                    </VStack>
                  </Box>
                ) : null}

                {/* Headers Section */}
                <VStack space="xs">
                  <Text size="xs" bold className="text-muted-foreground font-mono">
                    AUTHORIZATION BEARER HEADER (SCOPED hapi_ TOKEN)
                  </Text>
                  <Input className="h-12 rounded-xl bg-background">
                    <InputSlot className="pl-1">
                      <InputIcon as={KeyRound} className="text-warning" />
                    </InputSlot>
                    <InputField
                      value={bearerToken}
                      onChangeText={setBearerToken}
                      secureTextEntry={!showToken && bearerToken.length > 0}
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="font-mono"
                      placeholder="hapi_prefix_secret"
                    />
                    <InputSlot
                      className="pr-1"
                      onPress={() => setShowToken((prev) => !prev)}
                      accessibilityLabel={showToken ? 'Hide token' : 'Show token'}
                    >
                      <InputIcon as={showToken ? EyeOffIcon : EyeIcon} />
                    </InputSlot>
                  </Input>
                </VStack>

                {/* Optional Custom Request Header */}
                <HStack space="sm">
                  <Input className="flex-1 h-10 rounded-xl bg-background">
                    <InputField
                      value={customHeaderKey}
                      onChangeText={setCustomHeaderKey}
                      placeholder="Header name (optional)"
                      autoCapitalize="none"
                      className="font-mono text-xs"
                    />
                  </Input>
                  <Input className="flex-1 h-10 rounded-xl bg-background">
                    <InputField
                      value={customHeaderValue}
                      onChangeText={setCustomHeaderValue}
                      placeholder="Header value"
                      autoCapitalize="none"
                      className="font-mono text-xs"
                    />
                  </Input>
                </HStack>

                {/* Send + Copy cURL */}
                <HStack space="sm">
                  <Button
                    size="lg"
                    className="flex-1 rounded-xl"
                    disabled={sending}
                    onPress={() => void handleSendRequest()}
                  >
                    {sending ? (
                      <>
                        <ButtonSpinner />
                        <ButtonText>Executing...</ButtonText>
                      </>
                    ) : (
                      <>
                        <ButtonIcon as={Play} />
                        <ButtonText className="font-bold">Send GET Request</ButtonText>
                      </>
                    )}
                  </Button>

                  <Button
                    size="lg"
                    variant="secondary"
                    className="rounded-xl"
                    onPress={() => void handleCopyCurl()}
                  >
                    <ButtonIcon as={copiedCurl ? CheckIcon : CopyIcon} />
                    <ButtonText>
                      {copiedCurl ? 'Copied!' : 'Copy cURL'}
                    </ButtonText>
                  </Button>
                </HStack>
              </VStack>
            </Card>

            {/* Response & Telemetry Inspector */}
            <Card className="rounded-2xl bg-card border border-border p-5">
              <VStack space="md">
                {/* Recent Runs Selector */}
                {history.length > 1 ? (
                  <HStack space="xs" className="flex-wrap items-center">
                    <Text size="xs" bold className="text-muted-foreground">
                      RECENT:
                    </Text>
                    {history.map((run) => (
                      <Button
                        key={run.id}
                        size="sm"
                        variant={activeRun?.id === run.id ? 'secondary' : 'outline'}
                        onPress={() => setSelectedRunId(run.id)}
                      >
                        <ButtonText className="font-mono">
                          {run.status || 'ERR'} · {run.latencyMs}ms ({run.ranAt})
                        </ButtonText>
                      </Button>
                    ))}
                  </HStack>
                ) : null}

                {/* Inspector Mode Tabs */}
                <HStack className="items-center justify-between flex-wrap gap-2">
                  <HStack space="xs">
                    <Button
                      size="sm"
                      variant={outputTab === 'body' ? 'default' : 'outline'}
                      onPress={() => setOutputTab('body')}
                    >
                      <ButtonIcon as={Braces} />
                      <ButtonText>JSON Body</ButtonText>
                    </Button>
                    <Button
                      size="sm"
                      variant={outputTab === 'headers' ? 'default' : 'outline'}
                      onPress={() => setOutputTab('headers')}
                    >
                      <ButtonText>
                        Headers ({activeRun?.headers.length ?? 0})
                      </ButtonText>
                    </Button>
                    <Button
                      size="sm"
                      variant={outputTab === 'curl' ? 'default' : 'outline'}
                      onPress={() => setOutputTab('curl')}
                    >
                      <ButtonIcon as={FileCode2} />
                      <ButtonText>cURL</ButtonText>
                    </Button>
                  </HStack>

                  {activeRun ? (
                    <HStack space="xs" className="items-center">
                      <Badge
                        className={
                          activeRun.status >= 200 && activeRun.status < 300
                            ? 'rounded-md bg-success/15 border border-success/40'
                            : 'rounded-md bg-destructive/15 border border-destructive/40'
                        }
                      >
                        <BadgeText
                          className={
                            activeRun.status >= 200 && activeRun.status < 300
                              ? 'text-success font-mono'
                              : 'text-destructive font-mono'
                          }
                        >
                          {activeRun.status === 0
                            ? 'NETWORK ERR'
                            : `HTTP ${activeRun.status}`}
                        </BadgeText>
                      </Badge>

                      <Badge
                        variant="outline"
                        className="rounded-md border-info/40 bg-info/10"
                      >
                        <BadgeText className="text-info font-mono">
                          {activeRun.latencyMs}ms
                        </BadgeText>
                      </Badge>

                      <Badge
                        variant="outline"
                        className="rounded-md border-border bg-background"
                      >
                        <BadgeText className="text-muted-foreground font-mono">
                          {formatByteSize(activeRun.sizeBytes)}
                        </BadgeText>
                      </Badge>
                    </HStack>
                  ) : null}
                </HStack>

                <Divider className="bg-border" />

                {outputTab === 'curl' ? (
                  <Box className="rounded-xl bg-background border border-border p-4">
                    <Text selectable size="xs" className="text-primary font-mono">
                      {curlSnippet}
                    </Text>
                  </Box>
                ) : !activeRun ? (
                  <VStack space="xs" className="items-center py-8">
                    <Icon
                      as={Terminal}
                      size="lg"
                      className="text-muted-foreground"
                    />
                    <Text size="sm" bold className="text-foreground">
                      Ready to execute
                    </Text>
                    <Text size="xs" className="text-muted-foreground text-center">
                      Pick an endpoint above, attach a scoped hapi_ token, and tap
                      Send GET Request to inspect live status, headers, and JSON.
                    </Text>
                  </VStack>
                ) : outputTab === 'headers' ? (
                  <VStack space="xs">
                    {activeRun.headers.map((h) => (
                      <HStack
                        key={h.key}
                        className="items-center justify-between rounded-xl bg-background border border-border px-3 py-2 gap-3"
                      >
                        <Text size="xs" bold className="text-primary font-mono">
                          {h.key}
                        </Text>
                        <Text
                          selectable
                          size="xs"
                          isTruncated
                          className="text-foreground font-mono flex-1 text-right"
                        >
                          {h.value}
                        </Text>
                      </HStack>
                    ))}
                  </VStack>
                ) : (
                  <Box className="rounded-xl bg-background border border-border p-4 max-h-96">
                    <ScrollView>
                      <Text selectable size="xs" className="text-info font-mono">
                        {activeRun.body}
                      </Text>
                    </ScrollView>
                  </Box>
                )}
              </VStack>
            </Card>
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
