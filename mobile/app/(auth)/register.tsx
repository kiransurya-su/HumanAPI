import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Braces, Lock, Mail, ShieldCheck, User } from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform } from 'react-native';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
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
  CheckCircleIcon,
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
import { registerFormSchema, type RegisterFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';

export default function RegisterScreen() {
  const router = useRouter();
  const setAuthenticatedSession = useAuthStore((s) => s.setAuthenticatedSession);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    setConfirmationMessage(null);
    try {
      const result = await authApi.register({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
      });

      if (result.session) {
        await setAuthenticatedSession(result.user, result.session);
        return;
      }

      setConfirmationMessage(
        'Account created! Check your inbox to confirm your email, then sign in.',
      );
    } catch (err) {
      if (err instanceof MobileApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to create account right now. Please try again.');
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
          <Box className="w-full max-w-md self-center">
            <VStack space="lg">
              <HStack space="md" className="items-center">
                <Box className="h-11 w-11 rounded-2xl bg-primary/20 border border-primary/50 items-center justify-center">
                  <Icon as={Braces} size="md" className="text-primary" />
                </Box>
                <VStack>
                  <Heading size="xl" bold className="text-foreground">
                    Create an account
                  </Heading>
                  <Text size="xs" className="text-muted-foreground">
                    Set up your HumanAPI workspace.
                  </Text>
                </VStack>
              </HStack>

              <Card className="rounded-2xl bg-card border border-border p-6">
                <VStack space="md">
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

                  {confirmationMessage ? (
                    <Alert
                      variant="default"
                      className="rounded-xl border-success/50 bg-success/10"
                    >
                      <AlertIcon as={CheckCircleIcon} className="text-success" />
                      <AlertText className="text-success flex-1">
                        {confirmationMessage}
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
                            placeholder="Ada Lovelace"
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
                          <FormControlLabelText>
                            Password (8+ characters)
                          </FormControlLabelText>
                        </FormControlLabel>
                        <Input className="h-12 rounded-xl bg-background">
                          <InputSlot className="pl-1">
                            <InputIcon as={Lock} />
                          </InputSlot>
                          <InputField
                            placeholder="At least 8 characters"
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            accessibilityLabel="Password"
                            value={value}
                            onBlur={onBlur}
                            onChangeText={onChange}
                          />
                          <InputSlot
                            accessibilityLabel={showPassword ? 'Hide passwords' : 'Show passwords'}
                            className="pr-1"
                            onPress={() => setShowPassword((prev) => !prev)}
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

                  <Controller
                    control={control}
                    name="confirmPassword"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <FormControl isInvalid={Boolean(errors.confirmPassword)}>
                        <FormControlLabel>
                          <FormControlLabelText>Confirm password</FormControlLabelText>
                        </FormControlLabel>
                        <Input className="h-12 rounded-xl bg-background">
                          <InputSlot className="pl-1">
                            <InputIcon as={ShieldCheck} />
                          </InputSlot>
                          <InputField
                            placeholder="Repeat password"
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            accessibilityLabel="Confirm password"
                            value={value}
                            onBlur={onBlur}
                            onChangeText={onChange}
                          />
                        </Input>
                        {errors.confirmPassword ? (
                          <FormControlError>
                            <FormControlErrorIcon as={AlertCircleIcon} />
                            <FormControlErrorText>
                              {errors.confirmPassword.message}
                            </FormControlErrorText>
                          </FormControlError>
                        ) : null}
                      </FormControl>
                    )}
                  />

                  <Button
                    size="lg"
                    className="w-full rounded-xl h-12 mt-2"
                    disabled={isSubmitting}
                    onPress={handleSubmit(onSubmit)}
                  >
                    {isSubmitting ? (
                      <>
                        <ButtonSpinner />
                        <ButtonText>Creating account…</ButtonText>
                      </>
                    ) : (
                      <>
                        <ButtonText className="font-bold">Create Account</ButtonText>
                        <ButtonIcon as={ArrowRightIcon} />
                      </>
                    )}
                  </Button>

                  <Divider className="bg-border mt-2" />

                  <HStack space="xs" className="justify-center items-center pt-1">
                    <Text size="sm" className="text-muted-foreground">
                      Already have an account?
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
                        router.replace('/(auth)/login');
                      }}
                    >
                      <Text size="sm" bold className="text-primary">
                        Sign in →
                      </Text>
                    </Pressable>
                  </HStack>
                </VStack>
              </Card>
            </VStack>
          </Box>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
