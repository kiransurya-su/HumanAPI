import React from 'react';
import { ArrowUpRight } from 'lucide-react-native';
import { Box } from '@/components/ui/box';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

export type StatTone = 'primary' | 'info' | 'success' | 'warning';

const TONE_STYLES: Record<
  StatTone,
  {
    iconWrap: string;
    iconText: string;
    bar: string;
  }
> = {
  primary: {
    iconWrap: 'bg-primary/15 border-primary/40',
    iconText: 'text-primary',
    bar: 'bg-primary',
  },
  info: {
    iconWrap: 'bg-info/15 border-info/40',
    iconText: 'text-info',
    bar: 'bg-info',
  },
  success: {
    iconWrap: 'bg-success/15 border-success/40',
    iconText: 'text-success',
    bar: 'bg-success',
  },
  warning: {
    iconWrap: 'bg-warning/15 border-warning/40',
    iconText: 'text-warning',
    bar: 'bg-warning',
  },
};

interface StatCardProps {
  readonly label: string;
  readonly value: string | number;
  readonly subtitle: string;
  readonly icon: React.ElementType;
  readonly tone?: StatTone;
  readonly onPress?: () => void;
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'primary',
  onPress,
}: StatCardProps) {
  const toneCfg = TONE_STYLES[tone];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${label}: ${value}`}
      className="flex-1"
    >
      <Card className="w-full rounded-2xl bg-card border border-border p-4 data-[hover=true]:border-primary/60 data-[active=true]:bg-secondary">
        <Box className={`h-1 w-10 rounded-full mb-3 ${toneCfg.bar}`} />
        <VStack space="sm">
          <HStack className="items-center justify-between">
            <Box
              className={`h-10 w-10 rounded-xl border items-center justify-center ${toneCfg.iconWrap}`}
            >
              <Icon as={icon} size="md" className={toneCfg.iconText} />
            </Box>
            {onPress ? (
              <Icon
                as={ArrowUpRight}
                size="sm"
                className="text-muted-foreground"
              />
            ) : null}
          </HStack>

          <Heading size="2xl" bold className="text-foreground mt-1">
            {value}
          </Heading>

          <VStack space="xs">
            <Text size="sm" bold isTruncated className="text-foreground">
              {label}
            </Text>
            <Text size="xs" isTruncated className="text-muted-foreground">
              {subtitle}
            </Text>
          </VStack>
        </VStack>
      </Card>
    </Pressable>
  );
}
