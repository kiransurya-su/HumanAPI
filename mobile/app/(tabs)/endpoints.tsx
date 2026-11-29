import { Braces, Eye, KeyRound, SlidersHorizontal } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { CheckIcon, Icon } from '@/components/ui/icon';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

const DEMO_FIELDS = [
  'title',
  'author',
  'rating',
  'finished',
  'completedAt',
  'metadata',
] as const;

const DEMO_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains'] as const;

const SAMPLE_RECORD: Record<string, unknown> = {
  title: 'Designing Data-Intensive Applications',
  author: 'Martin Kleppmann',
  rating: 5,
  finished: true,
  completedAt: '2026-09-14',
  metadata: { genre: 'Systems Engineering', pages: 616 },
};

export default function EndpointsInteractivePreviewScreen() {
  const [selectedFields, setSelectedFields] = useState<string[]>([
    'title',
    'author',
    'rating',
    'finished',
  ]);
  const [allowedOps, setAllowedOps] = useState<string[]>(['eq', 'gte', 'contains']);

  const toggleField = (field: string) => {
    setSelectedFields((prev) => {
      if (prev.includes(field)) {
        return prev.length > 1 ? prev.filter((f) => f !== field) : prev;
      }
      return [...prev, field];
    });
  };

  const toggleOp = (op: string) => {
    setAllowedOps((prev) =>
      prev.includes(op) ? prev.filter((o) => o !== op) : [...prev, op],
    );
  };

  const projectedJson = useMemo(() => {
    const projected: Record<string, unknown> = {};
    for (const f of DEMO_FIELDS) {
      if (selectedFields.includes(f)) {
        projected[f] = SAMPLE_RECORD[f];
      }
    }
    return JSON.stringify(
      {
        data: [projected],
        meta: { total: 1, page: 1 },
      },
      null,
      2,
    );
  }, [selectedFields]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-12">
        <ResponsiveContainer>
          <VStack space="lg">
            <VStack space="xs">
              <HStack className="items-center justify-between">
                <Text size="xs" bold className="text-primary font-mono">
                  PLANE B PUBLISHER
                </Text>
                <Badge className="rounded-md bg-primary/15 border border-primary/40">
                  <BadgeText className="text-primary font-mono">
                    PHASE 3 & 4 PREVIEW
                  </BadgeText>
                </Badge>
              </HStack>
              <Heading size="2xl" bold className="text-foreground">
                API Builder & Scoped Tokens
              </Heading>
              <Text size="xs" className="text-muted-foreground">
                Interactive preview of field projection & whitelisted filter rules
              </Text>
            </VStack>

            <Card className="rounded-2xl bg-card border border-primary/30 p-5">
              <VStack space="md">
                <HStack space="sm" className="items-center rounded-xl bg-background border border-border p-3">
                  <Badge className="rounded bg-success/15 border border-success/40">
                    <BadgeText className="text-success font-mono">GET</BadgeText>
                  </Badge>
                  <Text size="sm" bold className="text-foreground font-mono flex-1">
                    /v1/data/reading-list
                  </Text>
                  <Icon as={KeyRound} size="sm" className="text-warning" />
                </HStack>

                {/* Interactive Field Projection Picker */}
                <VStack space="xs">
                  <HStack space="xs" className="items-center">
                    <Icon as={Eye} size="sm" className="text-primary" />
                    <Text size="sm" bold className="text-foreground">
                      1. Tap to Toggle Projected Fields ({selectedFields.length}/
                      {DEMO_FIELDS.length})
                    </Text>
                  </HStack>
                  <Text size="xs" className="text-muted-foreground">
                    Unselected fields stay private in PostgreSQL and are never
                    returned to external consumers.
                  </Text>
                  <HStack space="xs" className="flex-wrap pt-1">
                    {DEMO_FIELDS.map((field) => {
                      const active = selectedFields.includes(field);
                      return (
                        <Button
                          key={field}
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          onPress={() => toggleField(field)}
                        >
                          {active ? <ButtonIcon as={CheckIcon} /> : null}
                          <ButtonText className="font-mono">{field}</ButtonText>
                        </Button>
                      );
                    })}
                  </HStack>
                </VStack>

                <Divider className="bg-border" />

                {/* Interactive Operator Whitelist */}
                <VStack space="xs">
                  <HStack space="xs" className="items-center">
                    <Icon as={SlidersHorizontal} size="sm" className="text-info" />
                    <Text size="sm" bold className="text-foreground">
                      2. Whitelisted Filter Operators ({allowedOps.length})
                    </Text>
                  </HStack>
                  <HStack space="xs" className="flex-wrap pt-1">
                    {DEMO_OPERATORS.map((op) => {
                      const active = allowedOps.includes(op);
                      return (
                        <Button
                          key={op}
                          size="sm"
                          variant={active ? 'secondary' : 'outline'}
                          onPress={() => toggleOp(op)}
                        >
                          <ButtonText className="font-mono">{op}</ButtonText>
                        </Button>
                      );
                    })}
                  </HStack>
                </VStack>

                <Divider className="bg-border" />

                {/* Live Projected Output */}
                <VStack space="xs">
                  <HStack space="xs" className="items-center">
                    <Icon as={Braces} size="sm" className="text-success" />
                    <Text size="xs" bold className="text-success font-mono">
                      LIVE PROJECTED CONSUMER RESPONSE
                    </Text>
                  </HStack>
                  <Box className="rounded-xl bg-background border border-border p-3.5">
                    <Text size="xs" className="text-info font-mono">
                      {projectedJson}
                    </Text>
                  </Box>
                </VStack>
              </VStack>
            </Card>
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
