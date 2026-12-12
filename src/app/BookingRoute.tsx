import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { BookingPage } from '@/features/booking/pages/BookingPage';

export function BookingRoute() {
  const user = useAuthStore((state) => state.user);
  if (!user || (user.role !== UserRole.MEMBER && user.role !== UserRole.RECEPTIONIST)) return null;
  return (
    <BookingPage
      key={user.role + ':' + user.id}
      viewer={{ id: user.id, fullName: user.fullName, role: user.role }}
    />
  );
}
