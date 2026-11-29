import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { endpointsApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';
import type { EndpointAllowedFilter, EndpointSortConfig } from '@/types/api';

export function useEndpointsList(collectionId?: string) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: collectionId ? ['endpoints', 'list', collectionId] : ['endpoints', 'list'],
    queryFn: () => endpointsApi.list(collectionId),
    enabled: status === 'authenticated',
  });
}

export function useEndpointDetail(endpointId: string | undefined) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['endpoints', 'detail', endpointId],
    queryFn: () => endpointsApi.getById(endpointId!),
    enabled: status === 'authenticated' && Boolean(endpointId),
  });
}

export function useEndpointPreview(endpointId: string | undefined, page = 1, limit = 5) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['endpoints', 'preview', endpointId, page, limit],
    queryFn: () => endpointsApi.previewSaved(endpointId!, page, limit),
    enabled: status === 'authenticated' && Boolean(endpointId),
  });
}

export function useEndpointLogs(endpointId: string | undefined, page = 1, limit = 20) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['endpoints', 'logs', endpointId, page, limit],
    queryFn: () => endpointsApi.listLogs(endpointId!, page, limit),
    enabled: status === 'authenticated' && Boolean(endpointId),
  });
}

export function useCreateEndpoint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      collectionId: string;
      name: string;
      slug: string;
      selectedFields: string[];
      allowedFilters: EndpointAllowedFilter[];
      sort?: EndpointSortConfig | null;
      isActive?: boolean;
    }) => endpointsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateEndpoint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      id: string;
      input: {
        name?: string;
        slug?: string;
        selectedFields?: string[];
        allowedFilters?: EndpointAllowedFilter[];
        sort?: EndpointSortConfig | null;
        isActive?: boolean;
      };
    }) => endpointsApi.update(params.id, params.input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      void queryClient.invalidateQueries({
        queryKey: ['endpoints', 'detail', variables.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['endpoints', 'preview', variables.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useDeleteEndpoint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (endpointId: string) => endpointsApi.remove(endpointId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function usePreviewDraftEndpoint() {
  return useMutation({
    mutationFn: (input: {
      collectionId: string;
      slug?: string;
      selectedFields: string[];
      allowedFilters?: EndpointAllowedFilter[];
      sort?: EndpointSortConfig | null;
      limit?: number;
    }) => endpointsApi.previewDraft(input),
  });
}
