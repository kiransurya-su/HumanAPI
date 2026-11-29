import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tokensApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';

export function useEndpointTokens(endpointId: string | undefined) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['tokens', 'endpoint', endpointId],
    queryFn: () => tokensApi.listByEndpoint(endpointId!),
    enabled: status === 'authenticated' && Boolean(endpointId),
  });
}

export function useAllApiTokens(enabled = true) {
  const status = useAuthStore((s) => s.status);
  return useQuery({
    queryKey: ['tokens', 'all'],
    queryFn: () => tokensApi.listAll(),
    enabled: status === 'authenticated' && enabled,
  });
}

export function useCreateApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      endpointId: string;
      name: string;
      expiresInDays?: number | null;
    }) =>
      tokensApi.create(params.endpointId, {
        name: params.name,
        expiresInDays: params.expiresInDays,
      }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['tokens'] });
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      void queryClient.invalidateQueries({
        queryKey: ['endpoints', 'detail', variables.endpointId],
      });
    },
  });
}

export function useRevokeApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tokenId: string) => tokensApi.revoke(tokenId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tokens'] });
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
    },
  });
}

export function useRegenerateApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tokenId: string) => tokensApi.regenerate(tokenId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tokens'] });
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
    },
  });
}

export function useDeleteApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { tokenId: string; permanent?: boolean }) =>
      tokensApi.remove(params.tokenId, Boolean(params.permanent)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tokens'] });
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
    },
  });
}
