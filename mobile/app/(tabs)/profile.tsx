import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Activity,
  BookOpen,
  KeyRound,
  LogOut,
  Server,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Linking, Platform } from 'react-native';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import { Avatar, AvatarFallbackText } from '@/components/ui/avatar';
import { Badge, BadgeText } from '@/components/ui/badge';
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
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { MOBILE_ENV } from '@/config/env';
import { profileFormSchema, type ProfileFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError, usersApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUserProfile = useAuthStore((s) => s.setUserProfile);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [signingOut, setSigningOut] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: user?.displayName ?? '',
    },
  });

  const onSaveProfile = async (values: ProfileFormValues) => {
    setFeedback(null);
    try {
      const updated = await usersApi.updateMe({ displayName: values.displayName });
      await setUserProfile(updated);
      setFeedback({ kind: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof MobileApiError ? err.message : 'Could not save profile.',
      });
    }
  };

  const handleCopyUserId = async () => {
    if (
      user?.id &&
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard
    ) {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await authApi.logout();
    } catch {
      // Clear device credentials even if backend session already expired
    } finally {
      queryClient.clear();
      await clearAuth();
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-12">
        <ResponsiveContainer>
          <VStack space="lg">
            <VStack space="xs">
              <Text size="xs" bold className="text-primary font-mono">
                ACCOUNT & TRUST BOUNDARY
              </Text>
              <Heading size="2xl" bold className="text-foreground">
                Profile & Settings
              </Heading>
              <Text size="xs" className="text-muted-foreground">
                Owner identity, backend gateway, and device vault diagnostics
              </Text>
            </VStack>

            <Card className="rounded-2xl bg-card border border-border p-5">
              <VStack space="md">
                <HStack space="md" className="items-center justify-between flex-wrap">
                  <HStack space="md" className="items-center">
                    <Avatar className="h-12 w-12 bg-primary">
                      <AvatarFallbackText className="text-primary-foreground">
                        {user?.displayName || user?.email || 'User'}
                      </AvatarFallbackText>
                    </Avatar>
                    <VStack>
                      <Heading size="md" bold className="text-foreground">
                        {user?.displayName || 'HumanAPI Owner'}
                      </Heading>
                      <Text size="xs" className="text-muted-foreground">
                        {user?.email ?? 'Authenticated User'}
                      </Text>
                    </VStack>
                  </HStack>

                  {user?.id ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => void handleCopyUserId()}
                    >
                      <ButtonIcon as={copiedId ? CheckIcon : CopyIcon} />
                      <ButtonText className="font-mono">
                        {copiedId ? 'Copied ID' : `${user.id.slice(0, 8)}…`}
                      </ButtonText>
                    </Button>
                  ) : null}
                </HStack>

                <Divider className="bg-border" />

                {feedback ? (
                  <Alert
                    variant={feedback.kind === 'error' ? 'destructive' : 'default'}
                    className={
                      feedback.kind === 'success'
                        ? 'rounded-xl border-success/50 bg-success/10'
                        : 'rounded-xl border-destructive/50 bg-destructive/10'
                    }
                  >
                    <AlertIcon
                      as={
                        feedback.kind === 'success'
                          ? CheckCircleIcon
                          : AlertCircleIcon
                      }
                      className={
                        feedback.kind === 'success'
                          ? 'text-success'
                          : 'text-destructive'
                      }
                    />
                    <AlertText className="text-foreground flex-1">
                      {feedback.text}
                    </AlertText>
                  </Alert>
                ) : null}

                <Controller
                  control={control}
                  name="displayName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormControl isInvalid={Boolean(errors.displayName)}>
                      <FormControlLabel>
                        <FormControlLabelText>Display name</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="h-12 rounded-xl bg-background">
                        <InputSlot className="pl-1">
                          <InputIcon as={User} />
                        </InputSlot>
                        <InputField
                          placeholder="Your display name"
                          accessibilityLabel="Display name"
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                        />
                      </Input>
                      {errors.displayName ? (
                        <FormControlError>
                          <FormControlErrorIcon as={AlertCircleIcon} />
                          <FormControlErrorText>
                            {errors.displayName.message}
                          </FormControlErrorText>
                        </FormControlError>
                      ) : null}
                    </FormControl>
                  )}
                />

                <Button
                  size="default"
                  className="self-start rounded-xl"
                  disabled={isSubmitting || !isDirty}
                  onPress={handleSubmit(onSaveProfile)}
                >
                  {isSubmitting ? <ButtonSpinner /> : <ButtonIcon as={CheckIcon} />}
                  <ButtonText className="font-bold">Save Profile</ButtonText>
                </Button>
              </VStack>
            </Card>

            <Card className="rounded-2xl bg-card border border-border p-5">
              <VStack space="md">
                <Heading size="sm" bold className="text-foreground">
                  Security Architecture Diagnostics
                </Heading>

                <HStack className="items-center justify-between">
                  <HStack space="sm" className="items-center">
                    <Icon as={Server} size="sm" className="text-info" />
                    <Text size="xs" className="text-muted-foreground">
                      Express API Gateway
                    </Text>
                  </HStack>
                  <Text size="xs" bold className="text-foreground font-mono">
                    {MOBILE_ENV.API_URL}
                  </Text>
                </HStack>

                <HStack className="items-center justify-between">
                  <HStack space="sm" className="items-center">
                    <Icon as={KeyRound} size="sm" className="text-primary" />
                    <Text size="xs" className="text-muted-foreground">
                      Session Storage
                    </Text>
                  </HStack>
                  <Badge className="rounded bg-primary/15 border border-primary/40">
                    <BadgeText className="text-primary font-mono">
                      EXPO SECURESTORE
                    </BadgeText>
                  </Badge>
                </HStack>

                <HStack className="items-center justify-between">
                  <HStack space="sm" className="items-center">
                    <Icon as={ShieldCheck} size="sm" className="text-success" />
                    <Text size="xs" className="text-muted-foreground">
                      Client DB / Secret Keys
                    </Text>
                  </HStack>
                  <Badge className="rounded bg-success/15 border border-success/40">
                    <BadgeText className="text-success font-mono">
                      ZERO EXPOSED
                    </BadgeText>
                  </Badge>
                </HStack>
              </VStack>
            </Card>

            <Card className="rounded-2xl bg-card border border-border p-5">
              <VStack space="md">
                <Heading size="sm" bold className="text-foreground">
                  Developer Console & Reference
                </Heading>

                <HStack space="sm" className="flex-wrap">
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => router.push('/analytics')}
                  >
                    <ButtonIcon as={Activity} />
                    <ButtonText>Usage Analytics</ButtonText>
                  </Button>

                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => router.push('/endpoints/tokens')}
                  >
                    <ButtonIcon as={KeyRound} />
                    <ButtonText>API Token Vault</ButtonText>
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() =>
                      void Linking.openURL(`${MOBILE_ENV.API_URL}/api/docs`)
                    }
                  >
                    <ButtonIcon as={BookOpen} />
                    <ButtonText>Swagger / OpenAPI Docs</ButtonText>
                  </Button>
                </HStack>
              </VStack>
            </Card>

            <Button
              size="lg"
              variant="destructive"
              className="w-full rounded-xl h-12"
              disabled={signingOut}
              onPress={() => void onSignOut()}
              accessibilityLabel="Sign out of HumanAPI"
            >
              {signingOut ? (
                <>
                  <ButtonSpinner />
                  <ButtonText>Signing out...</ButtonText>
                </>
              ) : (
                <>
                  <ButtonIcon as={LogOut} />
                  <ButtonText className="font-bold">Sign Out of Workspace</ButtonText>
                </>
              )}
            </Button>
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
