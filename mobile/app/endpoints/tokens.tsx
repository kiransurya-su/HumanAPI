import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Clock,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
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
  CloseIcon,
  CopyIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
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
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import {
  useAllApiTokens,
  useCreateApiToken,
  useDeleteApiToken,
  useEndpointTokens,
  useRegenerateApiToken,
  useRevokeApiToken,
} from '@/hooks/useApiTokens';
import { useEndpointDetail, useEndpointsList } from '@/hooks/useEndpoints';
import { MobileApiError } from '@/services/api-client';
import type { ApiTokenItem, IssuedApiTokenResponse } from '@/types/api';

const EXPIRY_PRESETS: ReadonlyArray<{ label: string; days: number | null }> = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '365 days', days: 365 },
  { label: '7 days', days: 7 },
  { label: 'Never', days: null },
];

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

export default function TokenVaultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ endpointId?: string }>();
  const scopedEndpointId =
    typeof params.endpointId === 'string' && params.endpointId.length > 0
      ? params.endpointId
      : undefined;

  const { data: endpoint } = useEndpointDetail(scopedEndpointId);
  const { data: allEndpoints } = useEndpointsList();

  const endpointTokensQuery = useEndpointTokens(scopedEndpointId);
  const allTokensQuery = useAllApiTokens(!scopedEndpointId);

  const tokens = scopedEndpointId
    ? (endpointTokensQuery.data ?? [])
    : (allTokensQuery.data ?? []);
  const isLoading = scopedEndpointId
    ? endpointTokensQuery.isLoading
    : allTokensQuery.isLoading;
  const isRefetching = scopedEndpointId
    ? endpointTokensQuery.isRefetching
    : allTokensQuery.isRefetching;
  const refetch = scopedEndpointId
    ? endpointTokensQuery.refetch
    : allTokensQuery.refetch;

  const createMutation = useCreateApiToken();
  const revokeMutation = useRevokeApiToken();
  const regenerateMutation = useRegenerateApiToken();
  const deleteMutation = useDeleteApiToken();

  const [selectedMintEndpointId, setSelectedMintEndpointId] = useState<string>(
    scopedEndpointId ?? '',
  );
  const [tokenName, setTokenName] = useState('Personal Portfolio');
  const [expiresInDays, setExpiresInDays] = useState<number | null>(90);
  const [formError, setFormError] = useState<string | null>(null);

  // Revealed ONCE immediately after minting or regenerating
  const [newlyIssued, setNewlyIssued] = useState<IssuedApiTokenResponse | null>(
    null,
  );
  const [copiedSecret, setCopiedSecret] = useState<'token' | 'curl' | null>(null);
  const [pendingRevokeToken, setPendingRevokeToken] =
    useState<ApiTokenItem | null>(null);

  const targetEndpointId =
    scopedEndpointId || selectedMintEndpointId || allEndpoints?.[0]?.id || '';

  const handleMintToken = async () => {
    setFormError(null);
    if (!targetEndpointId) {
      setFormError('Select or create an endpoint before generating a token.');
      return;
    }
    if (!tokenName.trim()) {
      setFormError('Enter a descriptive label for this API token.');
      return;
    }

    try {
      const issued = await createMutation.mutateAsync({
        endpointId: targetEndpointId,
        name: tokenName.trim(),
        expiresInDays,
      });
      setNewlyIssued(issued);
      setCopiedSecret(null);
    } catch (err) {
      setFormError(
        err instanceof MobileApiError ? err.message : 'Unable to generate token.',
      );
    }
  };

  const handleRegenerate = async (tok: ApiTokenItem) => {
    setFormError(null);
    try {
      const issued = await regenerateMutation.mutateAsync(tok.id);
      setNewlyIssued(issued);
      setCopiedSecret(null);
    } catch (err) {
      setFormError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to rotate token right now.',
      );
    }
  };

  const handleConfirmRevoke = async () => {
    if (!pendingRevokeToken) return;
    try {
      await revokeMutation.mutateAsync(pendingRevokeToken.id);
    } finally {
      setPendingRevokeToken(null);
    }
  };

  const handleCopyIssued = async (kind: 'token' | 'curl') => {
    if (!newlyIssued) return;
    const text =
      kind === 'token'
        ? newlyIssued.rawToken
        : `curl -s "${MOBILE_ENV.API_URL}${newlyIssued.token.endpointPath}" \\\n  -H "Authorization: Bearer ${newlyIssued.rawToken}"`;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedSecret(kind);
      setTimeout(() => setCopiedSecret(null), 2000);
    }
  };

  const activeTokensCount = tokens.filter((t) => t.status === 'active').length;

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
              <Text size="xs" bold className="text-warning font-mono">
                SHA-256 SCOPED CREDENTIALS
              </Text>
              <Heading size="xl" bold isTruncated className="text-foreground">
                {endpoint ? `${endpoint.name} · Tokens` : 'API Token Vault'}
              </Heading>
            </VStack>
          </HStack>

          <Button
            size="icon"
            variant="outline"
            className="rounded-xl"
            onPress={() => void refetch()}
            accessibilityLabel="Refresh tokens"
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
            {/* One-Time Secret Reveal Card (Shown ONLY right after minting/rotating) */}
            {newlyIssued ? (
              <Card className="rounded-2xl bg-card border-2 border-warning p-5">
                <VStack space="md">
                  <HStack className="items-start justify-between gap-2">
                    <HStack space="sm" className="items-center flex-1">
                      <Icon as={ShieldAlert} size="md" className="text-warning" />
                      <VStack className="flex-1">
                        <Heading size="md" bold className="text-foreground">
                          Save Your Secret Token Now
                        </Heading>
                        <Text size="xs" className="text-warning">
                          Shown once! Only the SHA-256 hash is stored in PostgreSQL—we
                          can never display this secret again.
                        </Text>
                      </VStack>
                    </HStack>
                    <Button
                      size="icon"
                      variant="ghost"
                      onPress={() => setNewlyIssued(null)}
                      accessibilityLabel="Dismiss one-time token banner"
                    >
                      <ButtonIcon as={CloseIcon} />
                    </Button>
                  </HStack>

                  <Box className="rounded-xl bg-background border border-warning/50 p-3.5">
                    <Text selectable size="xs" bold className="text-info font-mono">
                      {newlyIssued.rawToken}
                    </Text>
                  </Box>

                  <HStack space="sm" className="flex-wrap">
                    <Button
                      size="sm"
                      onPress={() => void handleCopyIssued('token')}
                    >
                      <ButtonIcon
                        as={copiedSecret === 'token' ? CheckIcon : CopyIcon}
                      />
                      <ButtonText className="font-bold">
                        {copiedSecret === 'token' ? 'Copied Token!' : 'Copy Token'}
                      </ButtonText>
                    </Button>

                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => void handleCopyIssued('curl')}
                    >
                      <ButtonIcon
                        as={copiedSecret === 'curl' ? CheckIcon : CopyIcon}
                      />
                      <ButtonText>
                        {copiedSecret === 'curl' ? 'Copied cURL!' : 'Copy cURL'}
                      </ButtonText>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onPress={() =>
                        router.push({
                          pathname: '/(tabs)/playground',
                          params: {
                            slug: newlyIssued.token.endpointSlug,
                            token: newlyIssued.rawToken,
                          },
                        })
                      }
                    >
                      <ButtonIcon as={Terminal} />
                      <ButtonText>Test in Playground</ButtonText>
                    </Button>
                  </HStack>
                </VStack>
              </Card>
            ) : null}

            {/* Mint New Scoped Token Card */}
            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                <HStack space="sm" className="items-center">
                  <Icon as={KeyRound} size="sm" className="text-primary" />
                  <Heading size="md" bold className="text-foreground">
                    Generate Scoped Consumer Token
                  </Heading>
                </HStack>

                {formError ? (
                  <Alert
                    variant="destructive"
                    className="rounded-xl border-destructive/50 bg-destructive/10"
                  >
                    <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                    <AlertText className="text-destructive flex-1">
                      {formError}
                    </AlertText>
                  </Alert>
                ) : null}

                {!scopedEndpointId && allEndpoints && allEndpoints.length > 0 ? (
                  <VStack space="xs">
                    <Text size="xs" bold className="text-muted-foreground">
                      TARGET ENDPOINT SCOPE
                    </Text>
                    <HStack space="xs" className="flex-wrap">
                      {allEndpoints.map((ep) => (
                        <Button
                          key={ep.id}
                          size="sm"
                          variant={
                            targetEndpointId === ep.id ? 'default' : 'outline'
                          }
                          onPress={() => setSelectedMintEndpointId(ep.id)}
                        >
                          <ButtonText className="font-mono">{ep.path}</ButtonText>
                        </Button>
                      ))}
                    </HStack>
                  </VStack>
                ) : null}

                <FormControl>
                  <FormControlLabel>
                    <FormControlLabelText>Consumer Name</FormControlLabelText>
                  </FormControlLabel>
                  <Input className="h-12 rounded-xl bg-background">
                    <InputSlot className="pl-1">
                      <InputIcon as={KeyRound} className="text-warning" />
                    </InputSlot>
                    <InputField
                      placeholder="e.g. Personal Portfolio, Raycast Script"
                      value={tokenName}
                      onChangeText={setTokenName}
                    />
                  </Input>
                </FormControl>

                <VStack space="xs">
                  <HStack space="xs" className="items-center">
                    <Icon as={Clock} size="xs" className="text-info" />
                    <Text size="xs" bold className="text-muted-foreground">
                      TOKEN EXPIRATION
                    </Text>
                  </HStack>
                  <HStack space="xs" className="flex-wrap">
                    {EXPIRY_PRESETS.map((preset) => {
                      const active = expiresInDays === preset.days;
                      return (
                        <Button
                          key={preset.label}
                          size="sm"
                          variant={active ? 'secondary' : 'outline'}
                          onPress={() => setExpiresInDays(preset.days)}
                        >
                          {active ? <ButtonIcon as={CheckIcon} /> : null}
                          <ButtonText>{preset.label}</ButtonText>
                        </Button>
                      );
                    })}
                  </HStack>
                </VStack>

                <Button
                  size="lg"
                  className="rounded-xl"
                  disabled={createMutation.isPending}
                  onPress={() => void handleMintToken()}
                >
                  {createMutation.isPending ? <ButtonSpinner /> : null}
                  {!createMutation.isPending ? <ButtonIcon as={AddIcon} /> : null}
                  <ButtonText className="font-bold">
                    Mint 256-Bit Scoped Token
                  </ButtonText>
                </Button>
              </VStack>
            </Card>

            {/* Issued Tokens Inventory */}
            <HStack className="items-center justify-between">
              <Heading size="md" bold className="text-foreground">
                Issued Credentials ({activeTokensCount} active / {tokens.length}{' '}
                total)
              </Heading>
              <HStack space="xs" className="items-center">
                <Icon as={ShieldCheck} size="xs" className="text-success" />
                <Text size="xs" className="text-muted-foreground">
                  SHA-256 hashed
                </Text>
              </HStack>
            </HStack>

            {isLoading ? (
              <VStack className="items-center py-8">
                <Spinner size="large" className="text-primary" />
              </VStack>
            ) : tokens.length === 0 ? (
              <Card className="rounded-2xl bg-card border border-border p-8 items-center">
                <VStack space="sm" className="items-center max-w-sm">
                  <Icon as={KeyRound} size="xl" className="text-warning" />
                  <Heading size="sm" bold className="text-foreground">
                    No API tokens issued yet
                  </Heading>
                  <Text size="xs" className="text-muted-foreground text-center">
                    Mint a scoped token above to authenticate consumer GET requests
                    against {endpoint ? endpoint.path : '/v1/data/:slug'}.
                  </Text>
                </VStack>
              </Card>
            ) : (
              <VStack space="md">
                {tokens.map((tok) => {
                  const isActive = tok.status === 'active';
                  const isRevoked = tok.status === 'revoked';

                  return (
                    <Card
                      key={tok.id}
                      className={
                        isActive
                          ? 'rounded-2xl bg-card border border-border p-4'
                          : 'rounded-2xl bg-card/70 border border-border/60 p-4'
                      }
                    >
                      <VStack space="sm">
                        <HStack className="items-start justify-between gap-2">
                          <VStack space="xs" className="flex-1">
                            <HStack space="sm" className="items-center flex-wrap">
                              <Heading size="sm" bold className="text-foreground">
                                {tok.name}
                              </Heading>
                              <Badge
                                className={
                                  isActive
                                    ? 'rounded bg-success/15 border border-success/40'
                                    : isRevoked
                                      ? 'rounded bg-destructive/15 border border-destructive/40'
                                      : 'rounded bg-warning/15 border border-warning/40'
                                }
                              >
                                <BadgeText
                                  className={
                                    isActive
                                      ? 'text-success font-mono'
                                      : isRevoked
                                        ? 'text-destructive font-mono'
                                        : 'text-warning font-mono'
                                  }
                                >
                                  {tok.status.toUpperCase()}
                                </BadgeText>
                              </Badge>
                            </HStack>

                            <Text size="xs" className="text-info font-mono">
                              {tok.maskedPreview} · GET {tok.endpointPath}
                            </Text>
                          </VStack>
                        </HStack>

                        <HStack space="md" className="flex-wrap">
                          <Text size="2xs" className="text-muted-foreground">
                            Created:{' '}
                            {new Date(tok.createdAt).toLocaleDateString()}
                          </Text>
                          <Text size="2xs" className="text-muted-foreground">
                            Expires:{' '}
                            {tok.expiresAt
                              ? new Date(tok.expiresAt).toLocaleDateString()
                              : 'Never'}
                          </Text>
                          <Text size="2xs" className="text-muted-foreground">
                            Last used:{' '}
                            {tok.lastUsedAt
                              ? new Date(tok.lastUsedAt).toLocaleString()
                              : 'Never'}
                          </Text>
                        </HStack>

                        <Divider className="bg-border" />

                        <HStack space="xs" className="justify-end flex-wrap">
                          {isActive ? (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={regenerateMutation.isPending}
                                onPress={() => void handleRegenerate(tok)}
                              >
                                <ButtonIcon as={RotateCcw} />
                                <ButtonText>Regenerate</ButtonText>
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                className="border-destructive/40"
                                onPress={() => setPendingRevokeToken(tok)}
                              >
                                <ButtonIcon
                                  as={Trash2}
                                  className="text-destructive"
                                />
                                <ButtonText className="text-destructive">
                                  Revoke
                                </ButtonText>
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={deleteMutation.isPending}
                              onPress={() =>
                                deleteMutation.mutate({
                                  tokenId: tok.id,
                                  permanent: true,
                                })
                              }
                            >
                              <ButtonIcon
                                as={Trash2}
                                className="text-muted-foreground"
                              />
                              <ButtonText className="text-muted-foreground">
                                Remove Record
                              </ButtonText>
                            </Button>
                          )}
                        </HStack>
                      </VStack>
                    </Card>
                  );
                })}
              </VStack>
            )}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>

      {/* Revoke Confirmation Modal */}
      <Modal
        isOpen={Boolean(pendingRevokeToken)}
        onClose={() => setPendingRevokeToken(null)}
        size="sm"
      >
        <ModalBackdrop />
        <ModalContent>
          <ModalHeader>
            <Heading size="lg" bold className="text-foreground">
              Revoke API Token?
            </Heading>
            <ModalCloseButton>
              <Icon as={CloseIcon} size="sm" className="text-muted-foreground" />
            </ModalCloseButton>
          </ModalHeader>
          <ModalBody>
            <Text size="sm" className="text-muted-foreground">
              Any application using {pendingRevokeToken?.name} (
              {pendingRevokeToken?.prefix}…) will immediately receive HTTP 401
              REVOKED_TOKEN. This cannot be undone.
            </Text>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="outline"
              onPress={() => setPendingRevokeToken(null)}
            >
              <ButtonText>Cancel</ButtonText>
            </Button>
            <Button
              variant="destructive"
              disabled={revokeMutation.isPending}
              onPress={() => void handleConfirmRevoke()}
            >
              {revokeMutation.isPending ? <ButtonSpinner /> : null}
              <ButtonText>Revoke Token</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
