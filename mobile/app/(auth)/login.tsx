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
import { loginFormSchema, type LoginFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';
import { cardShadow, palette } from '@/theme/theme';

export default function LoginScreen() {
  const setAuthenticatedSession = useAuthStore((s) => s.setAuthenticatedSession);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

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
            <View style={styles.logoBadge}>
              <MaterialCommunityIcons name="api" size={30} color={palette.violetLight} />
            </View>
            <Text variant="headlineMedium" style={styles.title}>
              Welcome back
            </Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Sign in to manage your personal collections and scoped REST endpoints.
            </Text>
          </FadeInView>

          <FadeInView delay={90} style={[styles.card, cardShadow]}>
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

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <View>
                  <TextInput
                    mode="outlined"
                    label="Email address"
                    placeholder="you@domain.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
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
                    label="Password"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    textContentType="password"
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
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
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

            <Button
              mode="contained"
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              disabled={isSubmitting}
              accessibilityLabel="Sign in to HumanAPI"
              contentStyle={styles.submitContent}
              style={styles.submitButton}
              labelStyle={styles.submitLabel}
            >
              Sign In
            </Button>

            <View style={styles.securityNote}>
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={15}
                color={palette.cyanAccent}
              />
              <Text variant="labelSmall" style={styles.securityNoteText}>
                Session tokens are encrypted in device SecureStore
              </Text>
            </View>
          </FadeInView>

          <View style={styles.footerRow}>
            <Text variant="bodyMedium" style={styles.footerText}>
              New to HumanAPI?{' '}
            </Text>
            <Link href="/(auth)/register" asChild>
              <Text variant="bodyMedium" style={styles.footerLink}>
                Create an account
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
    marginBottom: 24,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: palette.violetContainer,
    borderWidth: 1,
    borderColor: palette.violetPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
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
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  securityNoteText: {
    color: palette.textSecondary,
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
