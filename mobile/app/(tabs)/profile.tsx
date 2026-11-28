import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Divider, HelperText, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInView } from '@/components/FadeInView';
import { MOBILE_ENV } from '@/config/env';
import { profileFormSchema, type ProfileFormValues } from '@/schemas/auth.schemas';
import { authApi, MobileApiError, usersApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';
import { cardShadow, palette } from '@/theme/theme';

export default function ProfileSettingsScreen() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUserProfile = useAuthStore((s) => s.setUserProfile);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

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
      setFeedback('Profile updated.');
    } catch (err) {
      if (err instanceof MobileApiError) {
        setFeedback(err.message);
      } else {
        setFeedback('Could not update profile.');
      }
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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text variant="headlineSmall" style={styles.heading}>
          Profile & Settings
        </Text>
        <Text variant="bodyMedium" style={styles.subheading}>
          Account identity and security boundary status
        </Text>

        <FadeInView delay={50} style={[styles.card, cardShadow]}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarCircle}>
              <Text variant="titleLarge" style={styles.avatarInitial}>
                {(user?.displayName || user?.email || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.identityCol}>
              <Text variant="titleMedium" style={styles.userName}>
                {user?.displayName || 'HumanAPI Owner'}
              </Text>
              <Text variant="bodySmall" style={styles.userEmail}>
                {user?.email ?? 'Authenticated User'}
              </Text>
            </View>
          </View>

          <Divider style={styles.divider} />

          <Controller
            control={control}
            name="displayName"
            render={({ field: { onChange, onBlur, value } }) => (
              <View>
                <TextInput
                  mode="outlined"
                  label="Display name"
                  accessibilityLabel="Display name"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={Boolean(errors.displayName)}
                  outlineStyle={styles.inputOutline}
                  style={styles.input}
                />
                {errors.displayName ? (
                  <HelperText type="error" visible>
                    {errors.displayName.message}
                  </HelperText>
                ) : null}
              </View>
            )}
          />

          {feedback ? (
            <Text variant="bodySmall" style={styles.feedbackText}>
              {feedback}
            </Text>
          ) : null}

          <Button
            mode="contained-tonal"
            onPress={handleSubmit(onSaveProfile)}
            loading={isSubmitting}
            disabled={isSubmitting || !isDirty}
            style={styles.saveButton}
          >
            Save Profile
          </Button>
        </FadeInView>

        <FadeInView delay={110} style={[styles.card, cardShadow, styles.cardGap]}>
          <Text variant="titleSmall" style={styles.sectionTitle}>
            Security & Boundary Diagnostics
          </Text>
          <View style={styles.diagRow}>
            <MaterialCommunityIcons
              name="server-security"
              size={18}
              color={palette.cyanAccent}
            />
            <Text variant="bodySmall" style={styles.diagLabel}>
              Backend Gateway:
            </Text>
            <Text variant="bodySmall" style={styles.diagValue} numberOfLines={1}>
              {MOBILE_ENV.API_URL}
            </Text>
          </View>
          <View style={styles.diagRow}>
            <MaterialCommunityIcons
              name="key-chain"
              size={18}
              color={palette.violetLight}
            />
            <Text variant="bodySmall" style={styles.diagLabel}>
              Credential Vault:
            </Text>
            <Text variant="bodySmall" style={styles.diagValue}>
              Expo SecureStore (Device-only)
            </Text>
          </View>
        </FadeInView>

        <Button
          mode="outlined"
          icon="logout"
          onPress={() => void onSignOut()}
          loading={signingOut}
          disabled={signingOut}
          textColor={palette.rose}
          style={styles.logoutButton}
          accessibilityLabel="Sign out of HumanAPI"
        >
          Sign Out
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 36,
  },
  heading: {
    color: palette.textPrimary,
    fontWeight: '800',
  },
  subheading: {
    color: palette.textSecondary,
    marginTop: 4,
    marginBottom: 20,
  },
  card: {
    backgroundColor: palette.bgSurface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.borderSubtle,
    padding: 20,
  },
  cardGap: {
    marginTop: 16,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: palette.violetContainer,
    borderWidth: 1,
    borderColor: palette.violetPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: palette.violetLight,
    fontWeight: '800',
  },
  identityCol: {
    flex: 1,
  },
  userName: {
    color: palette.textPrimary,
    fontWeight: '700',
  },
  userEmail: {
    color: palette.textSecondary,
    marginTop: 2,
  },
  divider: {
    marginVertical: 18,
    backgroundColor: palette.borderSubtle,
  },
  input: {
    backgroundColor: palette.bgElevated,
  },
  inputOutline: {
    borderRadius: 14,
  },
  feedbackText: {
    color: palette.cyanAccent,
    marginTop: 10,
  },
  saveButton: {
    marginTop: 14,
    borderRadius: 12,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontWeight: '700',
    marginBottom: 12,
  },
  diagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  diagLabel: {
    color: palette.textSecondary,
  },
  diagValue: {
    color: palette.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  logoutButton: {
    marginTop: 24,
    borderColor: palette.rose,
    borderRadius: 14,
  },
});
