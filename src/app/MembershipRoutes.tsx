import { MembershipsPage } from '@/features/memberships/pages/MembershipsPage';
import { useAuthStore } from '@/features/auth/store/authStore';

export function MembershipsRoute() {
  const user = useAuthStore((state) => state.user);
  return user ? <MembershipsPage viewer={user} /> : null;
}
