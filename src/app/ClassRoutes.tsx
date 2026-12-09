import { ClassesPage } from '@/features/classes/pages/ClassesPage';
import { useAuthStore } from '@/features/auth/store/authStore';

export function ClassesRoute() {
  const user = useAuthStore((state) => state.user);
  return user ? <ClassesPage viewer={user} /> : null;
}
