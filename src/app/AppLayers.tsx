import {
  matchPath,
  useLocation,
  useRoutes,
  type Location,
  type RouteObject,
} from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { readBackgroundLocation } from '@/shared/utils/modalRoute';

const CHECKOUT_PATHS = [ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT, ROUTES.PAYMENT_CHECKOUT];

const isCheckout = (pathname: string) => CHECKOUT_PATHS.some((path) => matchPath(path, pathname));

function RoutesAt({ routes, location }: { routes: RouteObject[]; location: Location }) {
  return useRoutes(routes, location);
}

/**
 * Vẽ trang theo URL. Riêng khi mở thanh toán từ một trang khác thì vẽ hai lớp:
 * trang cũ vẫn giữ nguyên bên dưới, cửa sổ thanh toán nằm bên trên.
 * Cả hai lớp đều đi qua ProtectedRoute và RoleGuard như bình thường.
 */
export function AppLayers({ routes }: { routes: RouteObject[] }) {
  const location = useLocation();
  const background = isCheckout(location.pathname) ? readBackgroundLocation(location.state) : null;

  return (
    <>
      <RoutesAt routes={routes} location={background ?? location} />
      {background && <RoutesAt routes={routes} location={location} />}
    </>
  );
}
