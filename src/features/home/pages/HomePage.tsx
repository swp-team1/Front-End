import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Dumbbell,
  Headphones,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import heroStudioPhoto from '@/assets/sportcore-studio-hall.webp';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND } from '@/shared/utils/format';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';
import { useAuthStore } from '@/features/auth/store/authStore';
import { PublicHeader } from '@/features/home/components/PublicHeader';
import { usePublicMembershipPackages } from '@/features/home/hooks/usePublicHome';

const FACILITY_SPECS = [
  { label: 'Giờ mở cửa', value: '05:30 – 21:30 hằng ngày' },
  { label: 'Thanh toán', value: 'PayOS VietQR & tại quầy' },
  { label: 'Quản lý lịch', value: 'Đặt lớp & gia hạn trực tuyến' },
] as const;

const CENTER_SERVICES = [
  {
    icon: Dumbbell,
    title: 'Khu tập gym và thể lực tự do',
    detail:
      'Khu tạ rời, khung squat, khu cardio và khoảng tập chức năng được bố trí thoáng sáng cho lịch tập cá nhân mỗi ngày.',
  },
  {
    icon: CalendarDays,
    title: 'Phòng studio lớp nhóm theo khung giờ',
    detail:
      'Mỗi buổi học giới hạn sức chứa theo từng phòng tập để huấn luyện viên quan sát kỹ thuật và điều chỉnh cường độ sát từng học viên.',
  },
  {
    icon: CreditCard,
    title: 'Theo dõi gói tập và lộ trình cá nhân',
    detail:
      'Thời hạn sử dụng, số buổi còn lại, lịch sử thanh toán và hóa đơn PDF đều đồng bộ trong tài khoản học viên của bạn.',
  },
  {
    icon: Headphones,
    title: 'Hỗ trợ tại quầy lễ tân xuyên suốt',
    detail:
      'Đội ngũ lễ tân tiếp nhận check-in, hỗ trợ đăng ký hộ tại quầy và giải đáp mọi yêu cầu liên quan đến lịch tập hay gói thành viên.',
  },
] as const;

const DISCIPLINE_PROGRAMS = [
  {
    name: 'Yoga & Mobility',
    meta: '60 phút · Studio yên tĩnh',
    summary:
      'Tập trung kiểm soát hơi thở, mở khớp và phục hồi biên độ vận động sau ngày làm việc hoặc giữa các buổi tập cường độ cao.',
  },
  {
    name: 'HIIT Conditioning',
    meta: '45 phút · Phòng đa năng',
    summary:
      'Chuỗi bài tập ngắt quãng nâng nhịp tim và sức bền tim mạch với giáo án phân cấp rõ cho người mới lẫn học viên tập lâu năm.',
  },
  {
    name: 'Strength & Functional',
    meta: '60 phút · Khu tạ & sân tập',
    summary:
      'Phát triển sức mạnh nền tảng, sự ổn định thân người và kỹ thuật nâng tạ an toàn dưới hướng dẫn trực tiếp của huấn luyện viên.',
  },
  {
    name: 'Bơi lội & Sức bền',
    meta: '60 phút · Hồ bơi tiêu chuẩn',
    summary:
      'Cải thiện kỹ thuật bơi, nhịp thở và sức bền toàn thân với khung giờ buổi sáng và buổi tối tách bạch theo trình độ.',
  },
] as const;

function buildOnboardingSteps(isAuthenticated: boolean): ProgressStepItem[] {
  return [
    {
      id: 'account',
      label: 'Tạo tài khoản học viên',
      description: isAuthenticated
        ? 'Bạn đã đăng nhập tài khoản SportCore'
        : 'Đăng ký email và số điện thoại tại trang đăng ký',
      status: isAuthenticated ? 'completed' : 'current',
    },
    {
      id: 'package',
      label: 'Chọn gói thành viên',
      description: 'So sánh thời hạn, số buổi và tạo đơn đăng ký',
      status: isAuthenticated ? 'current' : 'upcoming',
    },
    {
      id: 'payment',
      label: 'Thanh toán & nhận hóa đơn',
      description: 'Xác nhận trực tuyến qua PayOS hoặc tại quầy lễ tân',
      status: 'upcoming',
    },
    {
      id: 'booking',
      label: 'Đặt lớp & check-in tập luyện',
      description: 'Chọn khung giờ phù hợp và theo dõi chuyên cần',
      status: 'upcoming',
    },
  ];
}

export function HomePage() {
  const user = useAuthStore((s) => s.user);
  const packagesQuery = usePublicMembershipPackages();
  const packages = packagesQuery.data ?? [];

  const highlightedPackageId =
    packages.length >= 2 ? packages[Math.floor(packages.length / 2)].id : packages[0]?.id;

  const isStaff = user?.role === UserRole.MANAGER || user?.role === UserRole.RECEPTIONIST;
  const packageActionRoute = user
    ? user.role === UserRole.COACH
      ? ROUTES.DASHBOARD
      : ROUTES.MEMBERSHIPS
    : ROUTES.REGISTER;
  const packageActionLabel = !user
    ? 'Đăng ký để chọn gói'
    : isStaff
      ? 'Mở quản lý gói tập'
      : user.role === UserRole.COACH
        ? 'Vào bảng điều khiển'
        : 'Chọn gói trong tài khoản';

  const onboardingSteps = buildOnboardingSteps(Boolean(user));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicHeader />

      <main>
        {/* 1. Asymmetric Editorial Split Hero */}
        <section aria-labelledby="hero-heading" className="bg-white">
          <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-6 py-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-6">
              <h1
                id="hero-heading"
                className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-[1.12] tracking-[-0.03em] text-slate-950 sm:text-5xl lg:text-[52px]"
              >
                Rèn luyện bài bản trong một không gian thể thao đồng bộ
              </h1>
              <p className="mt-6 max-w-[54ch] text-base leading-relaxed text-slate-600 sm:text-lg">
                SportCore kết hợp khu tập gym, phòng studio đa bộ môn và hệ thống đặt lịch theo buổi
                trong cùng một nền tảng. Xem bảng giá gói thành viên minh bạch, đăng ký tài khoản
                học viên và chủ động sắp xếp lịch tập của riêng bạn.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {user ? (
                  <>
                    <Link
                      to={ROUTES.DASHBOARD}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <span>Vào bảng điều khiển</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <a
                      href="#goi-thanh-vien"
                      className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      Xem gói thành viên
                    </a>
                  </>
                ) : (
                  <>
                    <Link
                      to={ROUTES.REGISTER}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <span>Đăng ký thành viên</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <a
                      href="#goi-thanh-vien"
                      className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      Xem gói thành viên
                    </a>
                  </>
                )}
              </div>

              <dl className="mt-10 grid gap-5 border-t border-slate-200 pt-6 sm:grid-cols-3">
                {FACILITY_SPECS.map((spec) => (
                  <div key={spec.label}>
                    <dt className="text-xs font-medium text-slate-500">{spec.label}</dt>
                    <dd className="mt-1 text-sm font-medium text-slate-900 tabular-nums">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-6">
              <figure className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100">
                <img
                  src={heroStudioPhoto}
                  alt="Không gian sảnh tập thể thao SportCore với sàn gỗ tự nhiên kẻ vạch sân, tường xanh lục và ánh sáng ban mai qua khung cửa kính lớn"
                  width={672}
                  height={696}
                  fetchPriority="high"
                  className="aspect-[16/11] w-full object-cover object-center lg:aspect-[5/4]"
                />
              </figure>
            </div>
          </div>
        </section>

        {/* 2. Không gian & Dịch vụ — Architectural Spec Rows */}
        <section
          id="khong-gian"
          aria-labelledby="services-heading"
          className="border-t border-slate-200 bg-slate-50"
        >
          <div className="mx-auto grid max-w-[1320px] gap-10 px-6 py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-4">
              <h2
                id="services-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] text-slate-950 sm:text-3xl"
              >
                Không gian tập luyện và dịch vụ cốt lõi
              </h2>
              <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-slate-600 sm:text-base">
                Thiết kế hướng đến sự gọn gàng và tính nhất quán: từ trang thiết bị thực tế trên sàn
                tập đến công cụ đặt lịch và theo dõi gói thành viên của bạn.
              </p>
            </div>

            <ul className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-8">
              {CENTER_SERVICES.map((service) => {
                const Icon = service.icon;
                return (
                  <li
                    key={service.title}
                    className="grid gap-2.5 py-6 sm:grid-cols-12 sm:items-start sm:gap-6"
                  >
                    <span className="mt-0.5 text-emerald-700 sm:col-span-1">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-medium text-slate-950 sm:col-span-4">
                      {service.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 sm:col-span-7">
                      {service.detail}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 3. Bộ môn & Chương trình lớp học — Deep Court-Green Band */}
        <section
          id="lop-hoc"
          aria-labelledby="classes-heading"
          className="bg-emerald-950 text-white"
        >
          <div className="mx-auto max-w-[1320px] px-6 py-16 lg:px-8 lg:py-24">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <h2
                  id="classes-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] text-white sm:text-3xl"
                >
                  Bộ môn đào tạo và lớp học theo buổi
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-sm leading-relaxed text-emerald-100/85">
                  Lịch học từng tuần, huấn luyện viên phụ trách và số chỗ trống thực tế được mở trực
                  tiếp trong tài khoản sau khi đăng nhập.
                </p>
              </div>
            </div>

            <div className="mt-10 grid divide-y divide-white/12 border-y border-white/12 md:grid-cols-2 md:divide-y-0">
              {DISCIPLINE_PROGRAMS.map((program, idx) => (
                <article
                  key={program.name}
                  className={`py-7 md:px-7 ${
                    idx % 2 === 0 ? 'md:border-r md:border-white/12 md:pl-0' : 'md:pr-0'
                  } ${idx < 2 ? 'md:border-b md:border-white/12' : ''}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-medium text-white">{program.name}</h3>
                    <span className="text-xs font-medium text-emerald-200 tabular-nums">
                      {program.meta}
                    </span>
                  </div>
                  <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-emerald-100/80">
                    {program.summary}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-emerald-200/85">
                Lịch mở lớp theo ngày và thao tác đặt hoặc hủy chỗ yêu cầu tài khoản thành viên.
              </p>
              <Link
                to={user ? ROUTES.SCHEDULE : ROUTES.LOGIN}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-emerald-950 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>{user ? 'Xem lịch lớp của tôi' : 'Đăng nhập để xem lịch lớp'}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Gói thành viên — Live Public BE GET /api/v1/membership-packages */}
        <section
          id="goi-thanh-vien"
          aria-labelledby="packages-heading"
          className="border-b border-slate-200 bg-white"
        >
          <div className="mx-auto max-w-[1320px] px-6 py-16 lg:px-8 lg:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2
                  id="packages-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] text-slate-950 sm:text-3xl"
                >
                  Gói thành viên đang mở bán
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {USE_MOCK_API
                    ? 'Danh mục gói mẫu đang hiển thị ở chế độ xem trước (Mock). Khi kết nối API thật, dữ liệu được đọc trực tiếp từ máy chủ.'
                    : 'Bảng giá được tải trực tiếp từ hệ thống SportCore. Giá và thời hạn được chốt rõ ràng tại thời điểm bạn tạo đơn đăng ký.'}
                </p>
              </div>
              {packagesQuery.isSuccess && packages.length > 0 && (
                <p className="text-sm font-medium text-slate-500 tabular-nums">
                  {packages.length} gói đang mở bán
                </p>
              )}
            </div>

            <div className="mt-10">
              {packagesQuery.isPending && (
                <div
                  role="status"
                  aria-live="polite"
                  className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                >
                  <span className="sr-only">Đang tải danh sách gói thành viên</span>
                  {[1, 2, 3].map((slot) => (
                    <div
                      key={slot}
                      aria-hidden="true"
                      className="h-72 rounded-2xl border border-slate-200 bg-slate-50 p-6"
                    />
                  ))}
                </div>
              )}

              {packagesQuery.isError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-medium text-rose-900">
                      Không thể tải danh sách gói thành viên từ hệ thống
                    </p>
                    <p className="mt-1 text-xs text-rose-700">
                      {packagesQuery.error instanceof ApiClientError
                        ? packagesQuery.error.message
                        : 'Vui lòng kiểm tra kết nối máy chủ rồi thử lại.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void packagesQuery.refetch()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-rose-300 bg-white px-4 text-sm font-medium text-rose-800 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                  >
                    <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Thử lại</span>
                  </button>
                </div>
              )}

              {packagesQuery.isSuccess && packages.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
                  <p className="text-base font-medium text-slate-900">
                    Hiện chưa có gói thành viên nào đang mở bán
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    Bạn vẫn có thể tạo tài khoản học viên trước hoặc liên hệ quầy lễ tân để được tư
                    vấn gói tập sắp mở.
                  </p>
                </div>
              )}

              {packagesQuery.isSuccess && packages.length > 0 && (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {packages.map((pkg) => {
                    const isFeatured = pkg.id === highlightedPackageId && packages.length >= 2;
                    return (
                      <article
                        key={pkg.id}
                        className={`flex flex-col justify-between rounded-2xl p-6 ${
                          isFeatured
                            ? 'bg-white ring-2 ring-emerald-700'
                            : 'border border-slate-200 bg-slate-50/60'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-lg font-medium text-slate-950">{pkg.name}</h3>
                            <span className="shrink-0 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 tabular-nums">
                              {pkg.durationDays} ngày
                            </span>
                          </div>

                          <p className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.02em] text-slate-950 tabular-nums">
                            {formatCurrencyVND(pkg.price)}
                          </p>

                          {pkg.description && (
                            <p className="mt-3 text-sm leading-relaxed text-slate-600">
                              {pkg.description}
                            </p>
                          )}

                          <ul className="mt-6 space-y-2.5 border-t border-slate-200/80 pt-5 text-sm text-slate-700">
                            <li className="flex items-center gap-2.5">
                              <CalendarDays
                                className="h-4 w-4 shrink-0 text-emerald-700"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="tabular-nums">
                                Hiệu lực {pkg.durationDays} ngày kể từ ngày kích hoạt
                              </span>
                            </li>
                            <li className="flex items-center gap-2.5">
                              <Check
                                className="h-4 w-4 shrink-0 text-emerald-700"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="tabular-nums">
                                {pkg.sessionLimit === null
                                  ? 'Không giới hạn số buổi tập'
                                  : `${pkg.sessionLimit} buổi tập trong kỳ`}
                              </span>
                            </li>
                            <li className="flex items-center gap-2.5">
                              <Clock
                                className="h-4 w-4 shrink-0 text-emerald-700"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Hóa đơn PDF phát hành ngay khi xác nhận thanh toán</span>
                            </li>
                          </ul>
                        </div>

                        <div className="mt-8">
                          <Link
                            to={packageActionRoute}
                            className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                              isFeatured
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            <span>{packageActionLabel}</span>
                            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5. Quy trình tham gia — Showcasing Shared ProgressStepper */}
        <section id="quy-trinh" aria-labelledby="journey-heading" className="bg-slate-50">
          <div className="mx-auto max-w-[1320px] px-6 py-16 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <h2
                id="journey-heading"
                className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] text-slate-950 sm:text-3xl"
              >
                Bốn bước bắt đầu tập luyện
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Tiến trình đăng ký, thanh toán và đặt lớp được ghi nhận theo từng bước rõ ràng trong
                tài khoản học viên.
              </p>
            </div>

            <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <ProgressStepper
                ariaLabel="Quy trình tham gia tại SportCore"
                steps={onboardingSteps}
                orientation="responsive"
              />
            </div>

            {/* Closing CTA */}
            <div className="mt-12 flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-2xl">
                  {user
                    ? 'Tiếp tục quản lý lịch tập trong bảng điều khiển'
                    : 'Tạo tài khoản học viên để bắt đầu tập luyện tại SportCore'}
                </h3>
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Thông tin gói tập, lịch lớp và hóa đơn cá nhân chỉ hiển thị sau khi đăng nhập.
                  </span>
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                {user ? (
                  <Link
                    to={ROUTES.DASHBOARD}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <span>Vào bảng điều khiển</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to={ROUTES.REGISTER}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      <span>Tạo tài khoản học viên</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <Link
                      to={ROUTES.LOGIN}
                      className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                      Đăng nhập
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-4 px-6 py-8 text-sm text-slate-600 sm:flex-row sm:items-center lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-700 text-white">
              <Dumbbell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="font-[family-name:var(--font-display)] font-semibold text-slate-950">
              SportCore
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-xs text-slate-500">Hệ thống Quản lý Trung tâm Thể thao</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
            <a href="#goi-thanh-vien" className="hover:text-slate-950">
              Gói thành viên
            </a>
            <a href="#lop-hoc" className="hover:text-slate-950">
              Bộ môn & lớp học
            </a>
            {user ? (
              <Link to={ROUTES.DASHBOARD} className="hover:text-slate-950">
                Bảng điều khiển
              </Link>
            ) : (
              <>
                <Link to={ROUTES.LOGIN} className="hover:text-slate-950">
                  Đăng nhập
                </Link>
                <Link to={ROUTES.REGISTER} className="hover:text-slate-950">
                  Đăng ký
                </Link>
              </>
            )}
            <span className="text-slate-400 tabular-nums">© 2026 SportCore</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
