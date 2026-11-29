import { Play, Terminal, Zap } from 'lucide-react-native';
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
import { CheckIcon, CopyIcon, Icon } from '@/components/ui/icon';
import { Input, InputField } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';

interface PlaygroundResult {
  status: number;
  latencyMs: number;
  body: string;
}

export default function PlaygroundInteractiveScreen() {
  const [targetPath, setTargetPath] = useState('/health');
  const [bearerToken, setBearerToken] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [result, setResult] = useState<PlaygroundResult | null>(null);

  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  const fullUrl = `${MOBILE_ENV.API_URL}${normalizedPath}`;

  const curlSnippet = bearerToken.trim()
    ? `curl -i "${fullUrl}" \\\n  -H "Authorization: Bearer ${bearerToken.trim()}"`
    : `curl -i "${fullUrl}"`;

  const handleSendRequest = async () => {
    setSending(true);
    const start = Date.now();
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (bearerToken.trim()) {
        headers['Authorization'] = `Bearer ${bearerToken.trim()}`;
      }
      const res = await fetch(fullUrl, { method: 'GET', headers });
      const elapsed = Date.now() - start;
      const rawText = await res.text();
      let pretty = rawText;
      try {
        pretty = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep plain text if non-JSON
      }
      setResult({
        status: res.status,
        latencyMs: elapsed,
        body: pretty,
      });
    } catch (err) {
      setResult({
        status: 0,
        latencyMs: Date.now() - start,
        body: JSON.stringify(
          {
            error: 'NETWORK_ERROR',
            message:
              err instanceof Error
                ? err.message
                : `Could not reach ${MOBILE_ENV.API_URL}`,
          },
          null,
          2,
        ),
      });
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

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-12">
        <ResponsiveContainer>
          <VStack space="lg">
            <VStack space="xs">
              <Text size="xs" bold className="text-primary font-mono">
                LIVE API CONSOLE
              </Text>
              <Heading size="2xl" bold className="text-foreground">
                Testing Playground
              </Heading>
              <Text size="xs" className="text-muted-foreground">
                Execute live GET requests against your HumanAPI gateway and inspect
                latency
              </Text>
            </VStack>

            <Card className="rounded-2xl bg-card border border-border p-5">
              <VStack space="md">
                {/* Preset Route Pills */}
                <HStack space="xs" className="flex-wrap">
                  <Button
                    size="sm"
                    variant={normalizedPath === '/health' ? 'default' : 'outline'}
                    onPress={() => setTargetPath('/health')}
                  >
                    <ButtonIcon as={Zap} />
                    <ButtonText className="font-mono">GET /health</ButtonText>
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      normalizedPath === '/v1/data/reading-list'
                        ? 'default'
                        : 'outline'
                    }
                    onPress={() => setTargetPath('/v1/data/reading-list')}
                  >
                    <ButtonIcon as={Terminal} />
                    <ButtonText className="font-mono">
                      GET /v1/data/reading-list
                    </ButtonText>
                  </Button>
                </HStack>

                <VStack space="xs">
                  <Text size="xs" bold className="text-muted-foreground font-mono">
                    REQUEST PATH ({MOBILE_ENV.API_URL})
                  </Text>
                  <Input className="h-12 rounded-xl bg-background">
                    <InputField
                      value={targetPath}
                      onChangeText={setTargetPath}
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="font-mono"
                      placeholder="/v1/data/reading-list"
                    />
                  </Input>
                </VStack>

                <VStack space="xs">
                  <Text size="xs" bold className="text-muted-foreground font-mono">
                    OPTIONAL BEARER TOKEN (hapi_...)
                  </Text>
                  <Input className="h-12 rounded-xl bg-background">
                    <InputField
                      value={bearerToken}
                      onChangeText={setBearerToken}
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="font-mono"
                      placeholder="hapi_prefix_secret (Phase 4)"
                    />
                  </Input>
                </VStack>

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
                        <ButtonText>Sending...</ButtonText>
                      </>
                    ) : (
                      <>
                        <ButtonIcon as={Play} />
                        <ButtonText className="font-bold">Send Request</ButtonText>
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
                    <ButtonText>{copiedCurl ? 'Copied!' : 'cURL'}</ButtonText>
                  </Button>
                </HStack>

                <Divider className="bg-border" />

                {/* cURL Preview */}
                <Box className="rounded-xl bg-background border border-border p-3.5">
                  <Text size="xs" className="text-primary font-mono">
                    {curlSnippet}
                  </Text>
                </Box>

                {/* Live Response Inspector */}
                {result ? (
                  <VStack space="sm">
                    <HStack className="items-center justify-between">
                      <Badge
                        className={
                          result.status >= 200 && result.status < 300
                            ? 'rounded-md bg-success/15 border border-success/40'
                            : 'rounded-md bg-destructive/15 border border-destructive/40'
                        }
                      >
                        <BadgeText
                          className={
                            result.status >= 200 && result.status < 300
                              ? 'text-success font-mono'
                              : 'text-destructive font-mono'
                          }
                        >
                          {result.status === 0
                            ? 'NETWORK ERROR'
                            : `HTTP ${result.status}`}
                        </BadgeText>
                      </Badge>

                      <Badge
                        variant="outline"
                        className="rounded-md border-info/40 bg-info/10"
                      >
                        <BadgeText className="text-info font-mono">
                          {result.latencyMs}ms
                        </BadgeText>
                      </Badge>
                    </HStack>

                    <Box className="rounded-xl bg-background border border-border p-4">
                      <Text selectable size="xs" className="text-info font-mono">
                        {result.body}
                      </Text>
                    </Box>
                  </VStack>
                ) : (
                  <HStack space="sm" className="items-center justify-center py-3">
                    <Icon as={Terminal} size="sm" className="text-muted-foreground" />
                    <Text size="xs" className="text-muted-foreground">
                      Tap Send Request above to test your live backend gateway.
                    </Text>
                  </HStack>
                )}
              </VStack>
            </Card>
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
