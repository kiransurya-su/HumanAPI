import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import {
  Braces,
  Database,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform } from 'react-native';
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
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  Icon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { KeyboardAvoidingView } from '@/components/ui/keyboard-avoiding-view';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { loginFormSchema, type LoginFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';

export default function LoginScreen() {
  const router = useRouter();
  const setAuthenticatedSession = useAuthStore((s) => s.setAuthenticatedSession);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<'curl' | 'json'>('curl');

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const fillDemoCredentials = () => {
    setValue('email', 'demo@humanapi.dev', { shouldValidate: true });
    setValue('password', 'DemoHumanAPI#2026', { shouldValidate: true });
    setServerError(null);
  };

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const result = await authApi.login(values);
      if (!result.session) {
        setServerError('Login succeeded, but no active session was returned.');
        return;
      }
      await setAuthenticatedSession(result.user, result.session);
    } catch (err) {
      if (err instanceof MobileApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unexpected error signing in. Please try again.');
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-5 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <Box className="w-full max-w-5xl self-center flex-col lg:flex-row lg:items-center gap-8">
            {/* Left / Top Interactive Platform Showcase */}
            <VStack space="lg" className="flex-1">
              <HStack space="md" className="items-center">
                <Box className="h-12 w-12 rounded-2xl bg-primary/20 border border-primary/50 items-center justify-center">
                  <Icon as={Braces} size="lg" className="text-primary" />
                </Box>
                <VStack>
                  <Heading size="lg" bold className="text-foreground">
                    HumanAPI
                  </Heading>
                  <Text size="xs" className="text-primary font-mono">
                    PERSONAL DATA API PLATFORM
                  </Text>
                </VStack>
              </HStack>

              <VStack space="sm">
                <Heading size="3xl" bold className="text-foreground">
                  Turn personal collections into scoped REST APIs.
                </Heading>
                <Text size="md" className="text-muted-foreground">
                  Define typed schemas on mobile, store JSONB records, and publish
                  read-only endpoints in seconds.
                </Text>
              </VStack>

              {/* Interactive cURL / JSON Response Switcher */}
              <Card className="rounded-2xl bg-card border border-border p-4">
                <VStack space="md">
                  <HStack className="items-center justify-between">
                    <HStack space="xs">
                      <Button
                        size="sm"
                        variant={previewTab === 'curl' ? 'default' : 'outline'}
                        onPress={() => setPreviewTab('curl')}
                      >
                        <ButtonIcon as={Terminal} />
                        <ButtonText>cURL Request</ButtonText>
                      </Button>
                      <Button
                        size="sm"
                        variant={previewTab === 'json' ? 'default' : 'outline'}
                        onPress={() => setPreviewTab('json')}
                      >
                        <ButtonIcon as={Database} />
                        <ButtonText>200 JSON</ButtonText>
                      </Button>
                    </HStack>

                    <Badge className="bg-success/15 border border-success/40 rounded-md">
                      <BadgeText className="text-success normal-case font-mono">
                        GET · 12ms
                      </BadgeText>
                    </Badge>
                  </HStack>

                  <Box className="rounded-xl bg-background border border-border p-3.5">
                    <Text size="xs" className="text-info font-mono">
                      {previewTab === 'curl'
                        ? `$ curl "https://api.humanapi.dev/v1/data/reading-list?finished[eq]=true" \\\n  -H "Authorization: Bearer hapi_9a82f1_••••••••"`
                        : `{\n  "data": [{ "title": "Database Internals", "rating": 4.8 }],\n  "meta": { "total": 1, "page": 1 }\n}`}
                    </Text>
                  </Box>

                  <HStack space="md" className="items-center flex-wrap">
                    <HStack space="xs" className="items-center">
                      <Icon as={ShieldCheck} size="xs" className="text-success" />
                      <Text size="xs" className="text-muted-foreground">
                        Plane A JWT Owner
                      </Text>
                    </HStack>
                    <HStack space="xs" className="items-center">
                      <Icon as={KeyRound} size="xs" className="text-primary" />
                      <Text size="xs" className="text-muted-foreground">
                        Plane B SHA-256 Tokens
                      </Text>
                    </HStack>
                  </HStack>
                </VStack>
              </Card>
            </VStack>

            {/* Right / Bottom Sign-In Card */}
            <Card className="w-full lg:max-w-md rounded-2xl bg-card border border-border p-6">
              <VStack space="lg">
                <HStack className="items-start justify-between">
                  <VStack space="xs" className="flex-1 pr-2">
                    <Heading size="xl" bold className="text-foreground">
                      Sign In
                    </Heading>
                    <Text size="sm" className="text-muted-foreground">
                      Authenticate with your HumanAPI owner account
                    </Text>
                  </VStack>

                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={fillDemoCredentials}
                    accessibilityLabel="Auto-fill pre-seeded demo account"
                  >
                    <ButtonIcon as={Sparkles} />
                    <ButtonText>Demo Fill</ButtonText>
                  </Button>
                </HStack>

                {serverError ? (
                  <Alert
                    variant="destructive"
                    className="rounded-xl border-destructive/50 bg-destructive/10"
                  >
                    <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                    <AlertText className="text-destructive flex-1">
                      {serverError}
                    </AlertText>
                  </Alert>
                ) : null}

                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormControl isInvalid={Boolean(errors.email)}>
                      <FormControlLabel>
                        <FormControlLabelText>Email address</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="h-12 rounded-xl bg-background">
                        <InputSlot className="pl-1">
                          <InputIcon as={Mail} />
                        </InputSlot>
                        <InputField
                          placeholder="you@domain.com"
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          accessibilityLabel="Email address"
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                        />
                      </Input>
                      {errors.email ? (
                        <FormControlError>
                          <FormControlErrorIcon as={AlertCircleIcon} />
                          <FormControlErrorText>
                            {errors.email.message}
                          </FormControlErrorText>
                        </FormControlError>
                      ) : null}
                    </FormControl>
                  )}
                />

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <FormControl isInvalid={Boolean(errors.password)}>
                      <FormControlLabel>
                        <FormControlLabelText>Password</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="h-12 rounded-xl bg-background">
                        <InputSlot className="pl-1">
                          <InputIcon as={Lock} />
                        </InputSlot>
                        <InputField
                          placeholder="Enter password"
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          accessibilityLabel="Password"
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                        />
                        <InputSlot
                          className="pr-1"
                          onPress={() => setShowPassword((prev) => !prev)}
                          accessibilityLabel={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                        >
                          <InputIcon as={showPassword ? EyeOffIcon : EyeIcon} />
                        </InputSlot>
                      </Input>
                      {errors.password ? (
                        <FormControlError>
                          <FormControlErrorIcon as={AlertCircleIcon} />
                          <FormControlErrorText>
                            {errors.password.message}
                          </FormControlErrorText>
                        </FormControlError>
                      ) : null}
                    </FormControl>
                  )}
                />

                <Button
                  size="lg"
                  className="w-full rounded-xl h-12"
                  disabled={isSubmitting}
                  onPress={handleSubmit(onSubmit)}
                >
                  {isSubmitting ? (
                    <>
                      <ButtonSpinner />
                      <ButtonText>Signing in...</ButtonText>
                    </>
                  ) : (
                    <>
                      <ButtonText className="font-bold">Sign In to Studio</ButtonText>
                      <ButtonIcon as={ArrowRightIcon} />
                    </>
                  )}
                </Button>

                <Divider className="bg-border" />

                <HStack space="xs" className="justify-center items-center">
                  <Text size="sm" className="text-muted-foreground">
                    New to HumanAPI?
                  </Text>
                  <Pressable
                    onPress={() => {
                      if (
                        Platform.OS === 'web' &&
                        typeof document !== 'undefined' &&
                        document.activeElement instanceof HTMLElement
                      ) {
                        document.activeElement.blur();
                      }
                      router.replace('/(auth)/register');
                    }}
                  >
                    <Text size="sm" bold className="text-primary">
                      Create an account →
                    </Text>
                  </Pressable>
                </HStack>
              </VStack>
            </Card>
          </Box>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
