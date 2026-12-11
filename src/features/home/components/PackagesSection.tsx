import { Link } from 'react-router-dom';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { buttonClass } from '@/shared/components/buttonClass';
import { ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useAuthStore } from '@/features/auth/store/authStore';
import { usePublicMembershipPackages } from '@/features/home/hooks/usePublicHome';

/** Nút ở mỗi gói dẫn đi đâu thì tùy người xem là ai. */
function getPackageAction(role: UserRole | undefined): { to: string; label: string } {
  if (!role) return { to: ROUTES.REGISTER, label: 'Chọn gói' };
  if (role === UserRole.MEMBER) return { to: ROUTES.MEMBERSHIPS, label: 'Chọn gói' };
  if (role === UserRole.COACH) return { to: ROUTES.DASHBOARD, label: 'Vào bảng điều khiển' };
  return { to: ROUTES.MEMBERSHIPS, label: 'Quản lý gói' };
}

/** Giá chia đều theo ngày, làm tròn đến 100 đồng để dễ so sánh. */
const pricePerDay = (price: number, days: number) => Math.round(price / days / 100) * 100;

export function PackagesSection() {
  const role = useAuthStore((s) => s.user?.role);
  const packagesQuery = usePublicMembershipPackages();
  const packages = packagesQuery.data ?? [];
  const action = getPackageAction(role);

  return (
    <section
      id="goi-thanh-vien"
      aria-labelledby="packages-heading"
      className="home-section bg-surface"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="packages-heading" className="home-heading">
          Gói tập đang bán
        </h2>
        {packages.length > 0 && <p className="text-muted">{packages.length} gói đang mở bán</p>}
      </div>
      {USE_MOCK_API && <p className="mt-2 text-sm text-muted">Dữ liệu mẫu (chế độ Mock)</p>}

      <div className="mt-8 border-t-2 border-content">
        {packagesQuery.isPending && (
          <div className="pt-6">
            <LoadingRows label="Đang tải danh sách gói thành viên" />
          </div>
        )}
        {packagesQuery.isError && (
          <div className="pt-6">
            <ErrorState
              message={
                packagesQuery.error instanceof ApiClientError
                  ? packagesQuery.error.message
                  : 'Chưa tải được danh sách gói tập. Vui lòng thử lại.'
              }
              onRetry={() => void packagesQuery.refetch()}
            />
          </div>
        )}
        {packagesQuery.isSuccess && packages.length === 0 && (
          <div className="py-10">
            <p className="text-lg font-bold">Hiện chưa có gói thành viên nào đang mở bán</p>
            <p className="mt-1 text-muted">
              Bạn vẫn có thể tạo tài khoản trước, hoặc hỏi quầy lễ tân về gói sắp mở.
            </p>
          </div>
        )}
        {packages.map((pkg) => (
          <article
            key={pkg.id}
            className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-b border-line py-6 md:grid-cols-[1fr_1fr_auto] xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(180px,auto)_auto] xl:gap-8"
          >
            <div className="col-span-full xl:col-span-1">
              <h3 className="font-display text-[32px] leading-[1.1] font-extrabold">{pkg.name}</h3>
              {pkg.description && <p className="text-muted">{pkg.description}</p>}
            </div>
            <dl className="grid grid-cols-[.8fr_1.1fr_1.2fr] gap-4 tabular-nums max-md:col-span-full">
              <Fact label="Thời hạn" value={`${pkg.durationDays} ngày`} />
              <Fact
                label="Số buổi"
                value={pkg.sessionLimit === null ? 'Không giới hạn' : `${pkg.sessionLimit}`}
              />
              <Fact
                label="Tính theo ngày"
                value={`khoảng ${formatCurrencyVND(pricePerDay(pkg.price, pkg.durationDays))}`}
              />
            </dl>
            <p className="font-display text-[40px] leading-none font-extrabold md:text-right">
              {formatCurrencyVND(pkg.price)}
            </p>
            <Link
              to={action.to}
              aria-label={`${action.label}: ${pkg.name}`}
              className={buttonClass('secondary')}
            >
              {action.label}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
