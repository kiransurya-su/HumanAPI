import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { registerFormSchema, type RegisterFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';
import { cardShadow, palette } from '@/theme/theme';

export default function RegisterScreen() {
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
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <FadeInView style={styles.headerBlock}>
            <Text variant="headlineMedium" style={styles.title}>
              Create your vault
            </Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Store structured personal data and publish read-only endpoints in seconds.
            </Text>
          </FadeInView>

          <FadeInView delay={80} style={[styles.card, cardShadow]}>
            {serverError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={18}
                  color={palette.rose}
                />
                <Text variant="bodySmall" style={styles.errorText}>
                  {serverError}
                </Text>
              </View>
            ) : null}

            {confirmationMessage ? (
              <View style={styles.successBanner} accessibilityRole="alert">
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={18}
                  color={palette.emerald}
                />
                <Text variant="bodySmall" style={styles.successText}>
                  {confirmationMessage}
                </Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="displayName"
              render={({ field: { onChange, onBlur, value } }) => (
                <View>
                  <TextInput
                    mode="outlined"
                    label="Display name"
                    placeholder="Ada Lovelace"
                    accessibilityLabel="Display name"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.displayName)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={<TextInput.Icon icon="account-outline" />}
                  />
                  {errors.displayName ? (
                    <HelperText type="error" visible>
                      {errors.displayName.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldSpacing}>
                  <TextInput
                    mode="outlined"
                    label="Email address"
                    placeholder="you@domain.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    accessibilityLabel="Email address"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.email)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={<TextInput.Icon icon="email-outline" />}
                  />
                  {errors.email ? (
                    <HelperText type="error" visible>
                      {errors.email.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldSpacing}>
                  <TextInput
                    mode="outlined"
                    label="Password (8+ characters)"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    accessibilityLabel="Password"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.password)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={<TextInput.Icon icon="lock-outline" />}
                    right={
                      <TextInput.Icon
                        icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowPassword((prev) => !prev)}
                      />
                    }
                  />
                  {errors.password ? (
                    <HelperText type="error" visible>
                      {errors.password.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldSpacing}>
                  <TextInput
                    mode="outlined"
                    label="Confirm password"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    accessibilityLabel="Confirm password"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={Boolean(errors.confirmPassword)}
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                    left={<TextInput.Icon icon="shield-check-outline" />}
                  />
                  {errors.confirmPassword ? (
                    <HelperText type="error" visible>
                      {errors.confirmPassword.message}
                    </HelperText>
                  ) : null}
                </View>
              )}
            />

            <Button
              mode="contained"
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              disabled={isSubmitting}
              accessibilityLabel="Create HumanAPI account"
              contentStyle={styles.submitContent}
              style={styles.submitButton}
              labelStyle={styles.submitLabel}
            >
              Create Account
            </Button>
          </FadeInView>

          <View style={styles.footerRow}>
            <Text variant="bodyMedium" style={styles.footerText}>
              Already have an account?{' '}
            </Text>
            <Link href="/(auth)/login" asChild>
              <Text variant="bodyMedium" style={styles.footerLink}>
                Sign in
              </Text>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  headerBlock: {
    marginBottom: 22,
  },
  title: {
    color: palette.textPrimary,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: palette.textSecondary,
    marginTop: 6,
    lineHeight: 21,
  },
  card: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.roseContainer,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#FECDD3',
    flex: 1,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.emeraldContainer,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  successText: {
    color: '#A7F3D0',
    flex: 1,
  },
  input: {
    backgroundColor: palette.bgElevated,
  },
  inputOutline: {
    borderRadius: 14,
  },
  fieldSpacing: {
    marginTop: 12,
  },
  submitButton: {
    marginTop: 22,
    borderRadius: 14,
  },
  submitContent: {
    height: 50,
  },
  submitLabel: {
    fontWeight: '700',
    fontSize: 15,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    color: palette.textSecondary,
  },
  footerLink: {
    color: palette.violetLight,
    fontWeight: '700',
  },
});
