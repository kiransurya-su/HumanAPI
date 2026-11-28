import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '@/services/api-client';
import { useAuthStore } from '@/store/auth.store';

export function useDashboardSummary(days = 30) {
  const status = useAuthStore((s) => s.status);

  return useQuery({
    queryKey: ['analytics', 'summary', days],
    queryFn: () => analyticsApi.getSummary(days),
    enabled: status === 'authenticated',
    staleTime: 30_000,
  });
}
