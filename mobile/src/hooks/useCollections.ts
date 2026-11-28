import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collectionsApi, recordsApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';
import type { CollectionFieldDefinition } from '@/types/api';

export function useCollectionsList() {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['collections'],
    queryFn: () => collectionsApi.list(),
    enabled: status === 'authenticated',
  });
}

export function useCollectionDetail(collectionId: string | undefined) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['collections', collectionId],
    queryFn: () => collectionsApi.getById(collectionId!),
    enabled: status === 'authenticated' && Boolean(collectionId),
  });
}

export function useCreateCollection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      description?: string | null;
      fields: CollectionFieldDefinition[];
    }) => collectionsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateCollection(collectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name?: string;
      description?: string | null;
      fields?: CollectionFieldDefinition[];
    }) => collectionsApi.update(collectionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['collections', collectionId] });
    },
  });
}

export function useDeleteCollection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (collectionId: string) => collectionsApi.remove(collectionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useCollectionRecords(collectionId: string | undefined, page = 1, limit = 20) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['records', collectionId, page, limit],
    queryFn: () => recordsApi.listByCollection(collectionId!, page, limit),
    enabled: status === 'authenticated' && Boolean(collectionId),
  });
}

export function useRecordDetail(recordId: string | undefined) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['record', recordId],
    queryFn: () => recordsApi.getById(recordId!),
    enabled: status === 'authenticated' && Boolean(recordId),
  });
}

export function useCreateRecord(collectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => recordsApi.create(collectionId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['records', collectionId] });
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateRecord(collectionId: string, recordId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => recordsApi.update(recordId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['records', collectionId] });
      void queryClient.invalidateQueries({ queryKey: ['record', recordId] });
    },
  });
}

export function useDeleteRecord(collectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recordId: string) => recordsApi.remove(recordId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['records', collectionId] });
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useImportRecords(collectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (records: Array<Record<string, unknown>>) =>
      recordsApi.importJson(collectionId, records),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['records', collectionId] });
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}
