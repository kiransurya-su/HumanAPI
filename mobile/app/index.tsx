import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { palette } from '@/theme/theme';

export default function SplashScreen() {
  const pulse = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.05,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.92,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.container} accessibilityLabel="Loading HumanAPI">
      <Animated.View style={[styles.logoRing, { transform: [{ scale: pulse }] }]}>
        <MaterialCommunityIcons name="api" size={44} color={palette.violetLight} />
      </Animated.View>

      <Text variant="headlineMedium" style={styles.brand}>
        HumanAPI
      </Text>
      <Text variant="bodyMedium" style={styles.tagline}>
        Your personal data. Scoped REST APIs. Zero backend code.
      </Text>

      <ActivityIndicator
        animating
        color={palette.violetPrimary}
        size="small"
        style={styles.spinner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoRing: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: palette.violetContainer,
    borderWidth: 1.5,
    borderColor: palette.violetPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  brand: {
    color: palette.textPrimary,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  tagline: {
    color: palette.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  spinner: {
    marginTop: 32,
  },
});
