import '../global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { useAuthStore } from '@/store/auth.store';

function blurActiveWebElement(): void {
  if (
    Platform.OS === 'web' &&
    typeof document !== 'undefined' &&
    document.activeElement instanceof HTMLElement
  ) {
    document.activeElement.blur();
  }
}

function AuthNavigationGate() {
  const router = useRouter();
  const pathname = usePathname();
  const segments = useSegments();
  const status = useAuthStore((s) => s.status);
  const bootstrap = useAuthStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    blurActiveWebElement();
  }, [pathname]);

  useEffect(() => {
    if (status === 'bootstrapping') {
      return;
    }

    const firstSegment = segments[0];
    const inAuthGroup = firstSegment === '(auth)';
    const onSplash = !firstSegment;

    if (status === 'unauthenticated' && !inAuthGroup) {
      blurActiveWebElement();
      router.replace('/(auth)/login');
    } else if (status === 'authenticated' && (inAuthGroup || onSplash)) {
      blurActiveWebElement();
      router.replace('/(tabs)');
    }
  }, [router, segments, status]);

  return <Slot />;
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnReconnect: true,
          },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <GluestackUIProvider mode="dark">
          <StatusBar style="light" />
          <AuthNavigationGate />
        </GluestackUIProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
