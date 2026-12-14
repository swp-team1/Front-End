import { useQuery } from '@tanstack/react-query';
import { publicHomeApi } from '@/features/home/api/publicHomeApi';

export const PUBLIC_HOME_QUERY_KEYS = {
  activePackages: ['public-home', 'membership-packages'] as const,
};

export function usePublicMembershipPackages() {
  return useQuery({
    queryKey: PUBLIC_HOME_QUERY_KEYS.activePackages,
    queryFn: ({ signal }) => publicHomeApi.listActivePackages(signal),
    retry: false,
  });
}
