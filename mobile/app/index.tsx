import React from 'react';
import { Braces } from 'lucide-react-native';
import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { VStack } from '@/components/ui/vstack';

export default function SplashScreen() {
  return (
    <Box className="flex-1 bg-background items-center justify-center px-8">
      <VStack space="lg" className="items-center">
        <Box className="h-16 w-16 rounded-2xl bg-primary/20 border border-primary/50 items-center justify-center">
          <Icon as={Braces} size="xl" className="text-primary" />
        </Box>
        <Heading size="2xl" bold>HumanAPI</Heading>
        <Spinner size="small" className="text-primary" aria-label="Loading workspace" />
      </VStack>
    </Box>
  );
}
