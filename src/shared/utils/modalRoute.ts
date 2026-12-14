import type { Location } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';

const CHECKOUT_ORIGINS = new Set<string>([
  ROUTES.DASHBOARD,
  ROUTES.MEMBERSHIPS,
  ROUTES.PAYMENTS,
  ROUTES.PAYMENT_RETURN,
  ROUTES.PAYMENT_CANCEL,
]);

/**
 * Nút mở cửa sổ thanh toán gửi kèm `state.background` là trang đang đứng.
 * Có background thì checkout hiện dạng cửa sổ nổi, không có thì hiện cả trang.
 */
export function readBackgroundLocation(state: unknown): Location | null {
  if (!state || typeof state !== 'object') return null;
  const { background } = state as { background?: Partial<Location> };
  const isLocation =
    typeof background?.pathname === 'string' &&
    CHECKOUT_ORIGINS.has(background.pathname.toLowerCase().replace(/\/+$/, '')) &&
    typeof background.search === 'string' &&
    typeof background.hash === 'string' &&
    typeof background.key === 'string' &&
    background.key.length > 0;
  return isLocation ? (background as Location) : null;
}
