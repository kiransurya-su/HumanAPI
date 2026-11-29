import React from 'react';
import { Braces } from 'lucide-react-native';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

export default function SplashScreen() {
  return (
    <Box
      className="flex-1 bg-background items-center justify-center px-8"
      accessibilityLabel="Loading HumanAPI"
    >
      <VStack space="lg" className="items-center max-w-sm">
        <Box className="h-20 w-20 rounded-3xl bg-primary/20 border border-primary/50 items-center justify-center">
          <Icon as={Braces} size="xl" className="text-primary" />
        </Box>

        <Badge variant="outline" className="rounded-full px-3 py-1 border-primary/40 bg-primary/10">
          <BadgeText className="text-primary">PERSONAL DATA API STUDIO</BadgeText>
        </Badge>

        <VStack space="xs" className="items-center">
          <Heading size="3xl" bold className="text-foreground">
            HumanAPI
          </Heading>
          <Text size="sm" className="text-muted-foreground text-center">
            Store structured JSONB records and expose read-only REST endpoints
            protected by scoped tokens.
          </Text>
        </VStack>

        <Spinner size="large" className="text-primary mt-4" />
      </VStack>
    </Box>
  );
}
