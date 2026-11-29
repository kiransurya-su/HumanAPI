import { useRouter } from 'expo-router';
import { Braces, Database, FileJson2, Layers } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { FieldTypeBadge } from '@/components/FieldTypeBadge';
import { ResponsiveContainer } from '@/components/ResponsiveContainer';
import { Alert, AlertIcon, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonIcon, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  AddIcon,
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CloseIcon,
  Icon,
  SearchIcon,
} from '@/components/ui/icon';
import { Input, InputField, InputIcon, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { RefreshControl } from '@/components/ui/refresh-control';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useCollectionsList } from '@/hooks/useCollections';
import type { CollectionItem } from '@/types/api';

type FilterMode = 'all' | 'populated' | 'empty';

function CollectionCard({
  item,
  onOpen,
  onAddRecord,
}: {
  readonly item: CollectionItem;
  readonly onOpen: () => void;
  readonly onAddRecord: () => void;
}) {
  const [expandedSchema, setExpandedSchema] = useState(false);
  const visibleFields = expandedSchema ? item.fields : item.fields.slice(0, 4);

  return (
    <Card className="rounded-2xl bg-card border border-border p-5">
      <VStack space="md">
        <Pressable onPress={onOpen} accessibilityRole="button">
          <HStack space="md" className="items-center justify-between">
            <HStack space="md" className="items-center flex-1 pr-2">
              <Box className="h-12 w-12 rounded-xl bg-primary/15 border border-primary/40 items-center justify-center">
                <Icon as={Database} size="md" className="text-primary" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold isTruncated className="text-foreground">
                  {item.name}
                </Heading>
                <Text size="xs" isTruncated className="text-muted-foreground">
                  {item.description || `${item.fields.length} typed JSONB fields`}
                </Text>
              </VStack>
            </HStack>

            <Box className="h-9 w-9 rounded-xl bg-secondary border border-border items-center justify-center">
              <Icon as={ChevronRightIcon} size="sm" className="text-primary" />
            </Box>
          </HStack>
        </Pressable>

        {/* Field Type Badges */}
        <HStack space="xs" className="flex-wrap">
          {visibleFields.map((field) => (
            <FieldTypeBadge key={field.key} field={field} />
          ))}
          {item.fields.length > 4 ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setExpandedSchema((prev) => !prev)}
            >
              <ButtonText>
                {expandedSchema ? 'Show less' : `+${item.fields.length - 4} more`}
              </ButtonText>
              <ButtonIcon as={expandedSchema ? ChevronUpIcon : ChevronDownIcon} />
            </Button>
          ) : null}
        </HStack>

        <Divider className="bg-border" />

        {/* Interactive Card Footer */}
        <HStack className="items-center justify-between flex-wrap gap-2">
          <HStack space="md" className="items-center">
            <HStack space="xs" className="items-center">
              <Icon as={FileJson2} size="xs" className="text-info" />
              <Text size="xs" bold className="text-foreground">
                {item.recordsCount}{' '}
                {item.recordsCount === 1 ? 'record' : 'records'}
              </Text>
            </HStack>
            <HStack space="xs" className="items-center">
              <Icon as={Braces} size="xs" className="text-success" />
              <Text size="xs" bold className="text-foreground">
                {item.endpointsCount}{' '}
                {item.endpointsCount === 1 ? 'endpoint' : 'endpoints'}
              </Text>
            </HStack>
          </HStack>

          <HStack space="xs">
            <Button size="sm" variant="secondary" onPress={onAddRecord}>
              <ButtonIcon as={AddIcon} />
              <ButtonText>Add Record</ButtonText>
            </Button>
            <Button size="sm" variant="outline" onPress={onOpen}>
              <ButtonText>Inspect</ButtonText>
            </Button>
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}

export default function CollectionsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const { data, isLoading, isRefetching, isError, error, refetch } =
    useCollectionsList();

  const filtered = useMemo(() => {
    if (!data) {
      return [];
    }
    const q = search.trim().toLowerCase();
    return data.filter((col) => {
      if (filterMode === 'populated' && col.recordsCount === 0) {
        return false;
      }
      if (filterMode === 'empty' && col.recordsCount > 0) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        col.name.toLowerCase().includes(q) ||
        (col.description?.toLowerCase().includes(q) ?? false) ||
        col.fields.some((f) => f.key.toLowerCase().includes(q))
      );
    });
  }, [data, filterMode, search]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pt-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
          />
        }
      >
        <ResponsiveContainer>
          <VStack space="lg">
            {/* Header */}
            <HStack className="items-center justify-between">
              <VStack space="xs" className="flex-1 pr-3">
                <Text size="xs" bold className="text-primary font-mono">
                  DATA STORAGE ENGINE
                </Text>
                <Heading size="2xl" bold className="text-foreground">
                  Collections
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  JSONB schemas indexed with GIN & validated on every write
                </Text>
              </VStack>

              <Button
                size="default"
                onPress={() => router.push('/collections/editor')}
              >
                <ButtonIcon as={AddIcon} />
                <ButtonText className="font-bold">New Schema</ButtonText>
              </Button>
            </HStack>

            {/* Interactive Search & Filter Controls */}
            <VStack space="sm">
              <Input className="h-12 rounded-xl bg-card">
                <InputSlot className="pl-1">
                  <InputIcon as={SearchIcon} />
                </InputSlot>
                <InputField
                  placeholder="Search collections or field keys..."
                  value={search}
                  onChangeText={setSearch}
                />
                {search ? (
                  <InputSlot className="pr-1" onPress={() => setSearch('')}>
                    <InputIcon as={CloseIcon} />
                  </InputSlot>
                ) : null}
              </Input>

              <HStack space="sm" className="items-center">
                <Button
                  size="sm"
                  variant={filterMode === 'all' ? 'default' : 'outline'}
                  onPress={() => setFilterMode('all')}
                >
                  <ButtonIcon as={Layers} />
                  <ButtonText>All ({data?.length ?? 0})</ButtonText>
                </Button>
                <Button
                  size="sm"
                  variant={filterMode === 'populated' ? 'default' : 'outline'}
                  onPress={() => setFilterMode('populated')}
                >
                  <ButtonText>
                    With Records (
                    {data?.filter((c) => c.recordsCount > 0).length ?? 0})
                  </ButtonText>
                </Button>
                <Button
                  size="sm"
                  variant={filterMode === 'empty' ? 'default' : 'outline'}
                  onPress={() => setFilterMode('empty')}
                >
                  <ButtonText>
                    Empty ({data?.filter((c) => c.recordsCount === 0).length ?? 0})
                  </ButtonText>
                </Button>
              </HStack>
            </VStack>

            {/* Body */}
            {isLoading ? (
              <VStack space="sm" className="items-center py-12">
                <Spinner size="large" className="text-primary" />
                <Text size="sm" className="text-muted-foreground">
                  Loading schemas...
                </Text>
              </VStack>
            ) : isError ? (
              <Alert
                variant="destructive"
                className="rounded-2xl border-destructive/50 bg-destructive/10"
              >
                <AlertIcon as={AlertCircleIcon} className="text-destructive" />
                <AlertText className="text-foreground flex-1">
                  {error instanceof Error
                    ? error.message
                    : 'Could not load collections'}
                </AlertText>
              </Alert>
            ) : filtered.length === 0 ? (
              <Card className="rounded-2xl bg-card border border-border p-8 items-center">
                <VStack space="md" className="items-center max-w-md">
                  <Box className="h-14 w-14 rounded-2xl bg-primary/15 border border-primary/40 items-center justify-center">
                    <Icon as={Database} size="xl" className="text-primary" />
                  </Box>
                  <Heading size="lg" bold className="text-foreground text-center">
                    {search || filterMode !== 'all'
                      ? 'No matching collections'
                      : 'Design your first collection'}
                  </Heading>
                  <Text size="sm" className="text-muted-foreground text-center">
                    {search || filterMode !== 'all'
                      ? 'Try clearing your search or switching the filter tab above.'
                      : 'Define typed fields (string, number, boolean, date, json) and start storing validated JSONB documents.'}
                  </Text>
                  <Badge variant="outline" className="rounded-md border-border">
                    <BadgeText className="text-muted-foreground font-mono">
                      GIN INDEXED JSONB
                    </BadgeText>
                  </Badge>
                  {!search && filterMode === 'all' ? (
                    <Button
                      size="lg"
                      onPress={() => router.push('/collections/editor')}
                    >
                      <ButtonIcon as={AddIcon} />
                      <ButtonText className="font-bold">Create First Collection</ButtonText>
                    </Button>
                  ) : null}
                </VStack>
              </Card>
            ) : (
              <VStack space="md">
                {filtered.map((item) => (
                  <CollectionCard
                    key={item.id}
                    item={item}
                    onOpen={() => router.push(`/collections/${item.id}`)}
                    onAddRecord={() =>
                      router.push(`/collections/${item.id}/record-editor`)
                    }
                  />
                ))}
              </VStack>
            )}
          </VStack>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}
