'use client';
import React from 'react';
import { Switch as RNSwitch, View } from 'react-native';
import { createSwitch } from '@gluestack-ui/core/switch/creator';
import { tva } from '@gluestack-ui/utils/nativewind-utils';
import type { VariantProps } from '@gluestack-ui/utils/nativewind-utils';

const UISwitch = createSwitch({
  Root: RNSwitch,
});

const switchWrapperStyle = tva({
  base: 'items-center justify-center web:cursor-pointer data-[disabled=true]:opacity-40',
  variants: {
    size: {
      sm: 'scale-75',
      md: '',
      lg: 'scale-125',
    },
  },
});

type ISwitchProps = Omit<React.ComponentProps<typeof UISwitch>, 'className'> &
  VariantProps<typeof switchWrapperStyle> & { className?: string };

const Switch = React.forwardRef<
  React.ComponentRef<typeof UISwitch>,
  ISwitchProps
>(function Switch({ className, size = 'md', trackColor, ...props }, ref) {
  return (
    <View className={switchWrapperStyle({ size, class: className })}>
      <UISwitch
        ref={ref}
        trackColor={trackColor ?? { false: '#15203D', true: '#8B5CF6' }}
        thumbColor="#FFFFFF"
        {...props}
      />
    </View>
  );
});

Switch.displayName = 'Switch';
export { Switch };
