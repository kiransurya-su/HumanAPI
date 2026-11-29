'use client';
import React, { useEffect, useLayoutEffect } from 'react';
import { View, type ViewProps } from 'react-native';
import { OverlayProvider } from '@gluestack-ui/core/overlay/creator';
import { ToastProvider } from '@gluestack-ui/core/toast/creator';
import { Uniwind } from 'uniwind';

export type ModeType = 'light' | 'dark' | 'system';

const useSafeLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function GluestackUIProvider({
  mode = 'dark',
  ...props
}: {
  mode?: ModeType;
  children?: React.ReactNode;
  style?: ViewProps['style'];
}) {
  useSafeLayoutEffect(() => {
    if (mode === 'system') {
      Uniwind.setTheme('system');
      return;
    }
    Uniwind.setTheme(mode);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.add(mode);
      document.documentElement.classList.remove(mode === 'light' ? 'dark' : 'light');
      document.documentElement.style.colorScheme = mode;
    }
  }, [mode]);

  return (
    <View
      className="flex-1 bg-background min-h-screen"
      style={[{ width: '100%' }, props.style]}
    >
      <OverlayProvider>
        <ToastProvider>{props.children}</ToastProvider>
      </OverlayProvider>
    </View>
  );
}
