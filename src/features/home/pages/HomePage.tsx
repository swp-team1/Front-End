import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Dumbbell,
  Gift,
  Headphones,
  RefreshCw,
  Snowflake,
  Star,
  TreePine,
} from 'lucide-react';
import disciplineConditioningPhoto from '@/assets/discipline-conditioning.webp';
import disciplineStrengthPhoto from '@/assets/discipline-strength.webp';
import disciplineYogaPhoto from '@/assets/discipline-yoga.webp';
import heroChristmasPhoto from '@/assets/sportcore-hero-christmas.webp';
import heroStudioPhoto from '@/assets/sportcore-studio-hall.webp';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND } from '@/shared/utils/format';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  HOME_NAV_SECTIONS,
  PublicHeader,
  SantaHatMark,
} from '@/features/home/components/PublicHeader';
import { useHomePreferences } from '@/features/home/hooks/useHomePreferences';
import { usePublicMembershipPackages } from '@/features/home/hooks/usePublicHome';
import { useScrollSpy } from '@/features/home/hooks/useScrollSpy';

const SECTION_IDS = HOME_NAV_SECTIONS.map((s) => s.id);

const PLATFORM_FACTS = [
  { label: 'Gói thành viên', value: 'Bảng giá đồng bộ từ hệ thống' },
  { label: 'Thanh toán', value: 'PayOS VietQR & quầy lễ tân' },
  { label: 'Lịch tập', value: 'Đặt lớp theo buổi & phòng tập' },
] as const;

const CENTER_SERVICES = [
  {
    icon: Dumbbell,
    title: 'Quản lý gói thành viên minh bạch',
    detail:
      'Xem rõ thời hạn, giới hạn buổi tập, trạng thái kích hoạt và gia hạn trực tiếp trong tài khoản.',
  },
  {
    icon: CalendarDays,
    title: 'Lớp học theo bộ môn và khung giờ',
    detail:
      'Theo dõi lịch mở lớp theo từng phòng tập, đặt chỗ trước buổi học và hủy lịch chủ động khi thay đổi kế hoạch.',
  },
  {
    icon: CreditCard,
    title: 'Thanh toán trực tuyến và hóa đơn PDF',
    detail:
      'Xác nhận giao dịch qua PayOS VietQR theo phản hồi máy chủ và tải hóa đơn PDF ngay sau khi hoàn tất.',
  },
  {
    icon: Headphones,
    title: 'Hỗ trợ tại quầy lễ tân xuyên suốt',
    detail:
      'Tiếp nhận check-in, hỗ trợ đăng ký gói hộ tại quầy và xử lý yêu cầu hỗ trợ trong quá trình tập luyện.',
  },
] as const;

const FEATURED_DISCIPLINE = {
  name: 'Yoga & Mobility',
  summary: 'Kiểm soát hơi thở, mở khớp và phục hồi biên độ vận động trong không gian yên tĩnh',
  image: disciplineYogaPhoto,
  alt: 'Phòng tập Yoga và Mobility với sàn gỗ tự nhiên, thảm tập sắp hàng gọn gàng dưới ánh sáng ban mai',
} as const;

const SECONDARY_DISCIPLINES = [
  {
    name: 'Strength & Functional',
    summary: 'Phát triển sức mạnh nền tảng và kỹ thuật vận động bài bản',
    image: disciplineStrengthPhoto,
    alt: 'Khu tập Strength và Functional với khung tạ, tạ đơn và tường điểm nhấn xanh lục',
  },
  {
    name: 'Conditioning & Thể lực',
    summary: 'Rèn sức bền tim mạch và tốc độ theo cường độ phân cấp',
    image: disciplineConditioningPhoto,
    alt: 'Đường chạy Conditioning thảm xanh với hộp nhảy gỗ và dây thừng thể lực',
  },
] as const;

function buildOnboardingSteps(isAuthenticated: boolean): ProgressStepItem[] {
  return [
    {
      id: 'account',
      label: 'Tạo tài khoản',
      description: isAuthenticated
        ? 'Đã đăng nhập tài khoản'
        : 'Đăng ký bằng email và số điện thoại',
      status: isAuthenticated ? 'completed' : 'current',
    },
    {
      id: 'package',
      label: 'Chọn gói tập',
      description: 'So sánh thời hạn, số buổi và tạo đơn',
      status: isAuthenticated ? 'current' : 'upcoming',
    },
    {
      id: 'payment',
      label: 'Thanh toán & hóa đơn',
      description: 'Qua PayOS VietQR hoặc quầy lễ tân',
      status: 'upcoming',
    },
    {
      id: 'booking',
      label: 'Đặt lớp & tập luyện',
      description: 'Chọn khung giờ và theo dõi lịch tập',
      status: 'upcoming',
    },
  ];
}

/** Quiet editorial muted-wine emblem medallion echoing winter club stationery. */
function FestiveSectionSeal({
  icon: Icon,
}: {
  icon: typeof Snowflake | typeof TreePine | typeof Gift | typeof Star;
}) {
  return (
    <span
      aria-hidden="true"
      className="home-holiday-pop inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[#f7f3eb]"
      style={{
        backgroundColor: 'var(--home-holiday-burgundy)',
        borderColor: 'var(--home-holiday-line)',
      }}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
    </span>
  );
}

/** Subtle extending hairline accent beside section headings in Christmas mode. */
function FestiveHeadingRule() {
  return (
    <span
      aria-hidden="true"
      className="home-holiday-pop hidden h-px w-14 shrink-0 sm:inline-block"
      style={{ backgroundColor: 'var(--home-holiday-line)' }}
    />
  );
}

/** Minimal architectural winter pine-horizon silhouette band (zero pixel art, static SVG). */
function WinterHorizonTrim({ variant = 'hero' }: { variant?: 'hero' | 'footer' }) {
  const frontFill = variant === 'footer' ? 'var(--home-footer-bg)' : 'var(--home-bg)';
  const backFill = variant === 'footer' ? 'rgba(26, 56, 46, 0.35)' : 'var(--home-horizon-back)';

  return (
    <div aria-hidden="true" className="pointer-events-none relative w-full overflow-hidden">
      <svg
        viewBox="0 0 1440 34"
        fill="none"
        preserveAspectRatio="none"
        className="block h-5 w-full sm:h-7"
      >
        <path
          d="M0 34V24C140 16 260 22 410 18C560 14 700 22 860 16C1020 10 1190 21 1320 17C1375 15 1412 18 1440 20V34H0Z"
          fill={backFill}
        />
        <path
          d="M0 34V28L36 28L44 16L52 28L66 28L72 20L78 28H258L265 18L272 28H486L495 14L504 28L516 28L522 20L528 28H794L802 17L810 28H1068L1077 13L1086 28L1098 28L1104 20L1110 28H1356L1364 16L1372 28H1440V34H0Z"
          fill={frontFill}
        />
      </svg>
    </div>
  );
}

export function HomePage() {
  const user = useAuthStore((s) => s.user);
  const { themeMode, resolvedTheme, setThemeMode, christmasEnabled, toggleChristmas } =
    useHomePreferences();
  const { activeId, scrollToSection } = useScrollSpy(SECTION_IDS, 88);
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
  const heroImage = christmasEnabled ? heroChristmasPhoto : heroStudioPhoto;
  const heroAlt = christmasEnabled
    ? 'Không gian sảnh tập thể thao SportCore mùa Giáng sinh với sàn gỗ, khung tạ, vòng gỗ treo, cây thông trang trí ánh đèn dịu và dây thông trên xà nhà'
    : 'Không gian sảnh tập thể thao SportCore với sàn gỗ tự nhiên kẻ vạch sân, tường xanh lục và ánh sáng ban mai qua khung cửa kính lớn';

  return (
    <div className="home-shell min-h-screen">
      <PublicHeader
        activeSectionId={activeId}
        onNavigateSection={scrollToSection}
        themeMode={themeMode}
        onThemeModeChange={setThemeMode}
        christmasEnabled={christmasEnabled}
        onToggleChristmas={toggleChristmas}
      />

      <main>
        {/* 1. Asymmetric Editorial Split Hero */}
        <section
          aria-labelledby="hero-heading"
          className={cn(
            'relative border-b transition-colors duration-300',
            christmasEnabled && 'home-winter-snow',
          )}
          style={{
            backgroundColor: 'var(--home-surface)',
            borderColor: 'var(--home-border)',
          }}
        >
          <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-6 pt-24 pb-10 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-28 lg:pb-14">
            <div className="lg:col-span-6">
              {christmasEnabled && (
                <div
                  className="home-holiday-pop mb-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium"
                  style={{
                    borderColor: 'var(--home-border-strong)',
                    backgroundColor: 'var(--home-holiday-burgundy-soft)',
                    color: resolvedTheme === 'dark' ? '#e5d8c5' : '#65212d',
                  }}
                >
                  <Snowflake
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Không gian mùa lễ hội tháng 12 tại SportCore</span>
                </div>
              )}

              <h1
                id="hero-heading"
                className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-[1.12] tracking-[-0.03em] sm:text-5xl lg:text-[50px]"
                style={{ color: 'var(--home-fg)' }}
              >
                Rèn luyện bài bản trong một không gian thể thao đồng bộ
              </h1>
              <p
                className="mt-5 max-w-[54ch] text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--home-fg-muted)' }}
              >
                SportCore kết nối gói thành viên, lịch mở lớp theo buổi và quy trình thanh toán
                trong cùng một nền tảng. Xem bảng giá công khai, tạo tài khoản học viên và chủ động
                quản lý lịch tập của riêng bạn.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {user ? (
                  <>
                    <Link
                      to={ROUTES.DASHBOARD}
                      className="home-cta-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      <span>Vào bảng điều khiển</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <a
                      href="#goi-thanh-vien"
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection('goi-thanh-vien');
                      }}
                      className="inline-flex h-11 items-center rounded-xl border px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                      style={{
                        borderColor: 'var(--home-border-strong)',
                        color: 'var(--home-fg)',
                        backgroundColor: 'var(--home-surface)',
                      }}
                    >
                      Xem gói thành viên
                    </a>
                  </>
                ) : (
                  <>
                    <Link
                      to={ROUTES.REGISTER}
                      className="home-cta-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      <span>Đăng ký thành viên</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                    <a
                      href="#goi-thanh-vien"
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection('goi-thanh-vien');
                      }}
                      className="inline-flex h-11 items-center rounded-xl border px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                      style={{
                        borderColor: 'var(--home-border-strong)',
                        color: 'var(--home-fg)',
                        backgroundColor: 'var(--home-surface)',
                      }}
                    >
                      Xem gói thành viên
                    </a>
                  </>
                )}
              </div>

              <dl
                className="mt-8 grid gap-4 border-t pt-5 sm:grid-cols-3"
                style={{ borderColor: 'var(--home-border)' }}
              >
                {PLATFORM_FACTS.map((spec) => (
                  <div key={spec.label}>
                    <dt className="text-xs font-medium" style={{ color: 'var(--home-fg-subtle)' }}>
                      {spec.label}
                    </dt>
                    <dd
                      className="mt-1 text-sm font-medium tabular-nums"
                      style={{ color: 'var(--home-fg)' }}
                    >
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-6">
              <figure
                className="relative overflow-hidden rounded-2xl border transition-[border-color,box-shadow] duration-300"
                style={{
                  borderColor: christmasEnabled
                    ? 'var(--home-border-strong)'
                    : 'var(--home-border)',
                  backgroundColor: 'var(--home-surface-subtle)',
                  boxShadow: christmasEnabled
                    ? '0 16px 36px -20px rgba(14, 34, 28, 0.36)'
                    : undefined,
                }}
              >
                <img
                  src={heroImage}
                  alt={heroAlt}
                  width={1280}
                  height={720}
                  fetchPriority="high"
                  className={cn(
                    'aspect-[16/10] w-full object-cover object-center transition-[filter] duration-300 lg:aspect-[4/3]',
                    christmasEnabled && 'brightness-[0.96] saturate-[0.88]',
                  )}
                />
              </figure>
            </div>
          </div>

          {christmasEnabled && <WinterHorizonTrim variant="hero" />}
        </section>

        {/* 2. Không gian & Dịch vụ — Tight Architectural Spec List */}
        <section
          id="khong-gian"
          aria-labelledby="services-heading"
          className="scroll-mt-24 transition-colors duration-300"
          style={{ backgroundColor: 'var(--home-bg)' }}
        >
          <div className="mx-auto grid max-w-[1320px] gap-8 px-6 py-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
            <div className="lg:col-span-4">
              <div className="flex items-start gap-3">
                {christmasEnabled && (
                  <span className="mt-1">
                    <FestiveSectionSeal icon={TreePine} />
                  </span>
                )}
                <h2
                  id="services-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-3xl"
                  style={{ color: 'var(--home-fg)' }}
                >
                  Không gian tập luyện và dịch vụ cốt lõi
                </h2>
              </div>
              <p
                className="mt-3 max-w-[42ch] text-sm leading-relaxed sm:text-base"
                style={{ color: 'var(--home-fg-muted)' }}
              >
                Mọi thao tác từ chọn gói tập, thanh toán đến đặt lịch lớp đều đồng bộ trên một hệ
                thống nhất quán.
              </p>
            </div>

            <ul
              className="divide-y border-y lg:col-span-8"
              style={{
                borderColor: 'var(--home-border)',
              }}
            >
              {CENTER_SERVICES.map((service) => {
                const Icon = service.icon;
                return (
                  <li
                    key={service.title}
                    className="grid gap-2 py-5 sm:grid-cols-12 sm:items-start sm:gap-6"
                    style={{ borderColor: 'var(--home-border)' }}
                  >
                    <span
                      className="mt-0.5 sm:col-span-1"
                      style={{ color: 'var(--home-accent-ink)' }}
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3
                      className="text-base font-medium sm:col-span-4"
                      style={{ color: 'var(--home-fg)' }}
                    >
                      {service.title}
                    </h3>
                    <p
                      className="text-sm leading-relaxed sm:col-span-7"
                      style={{ color: 'var(--home-fg-muted)' }}
                    >
                      {service.detail}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 3. Bộ môn & Lớp học — Redesigned Editorial Photo Showcase */}
        <section
          id="lop-hoc"
          aria-labelledby="classes-heading"
          className="scroll-mt-24 border-y transition-colors duration-300"
          style={{
            backgroundColor: 'var(--home-surface)',
            borderColor: 'var(--home-border)',
          }}
        >
          <div className="mx-auto max-w-[1320px] px-6 py-12 lg:px-8 lg:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-3">
                  {christmasEnabled && <FestiveSectionSeal icon={Snowflake} />}
                  <h2
                    id="classes-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-3xl"
                    style={{ color: 'var(--home-fg)' }}
                  >
                    Bộ môn & lớp học
                  </h2>
                  {christmasEnabled && <FestiveHeadingRule />}
                </div>
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: 'var(--home-fg-muted)' }}
                >
                  Lịch mở lớp theo tuần và số chỗ trống thực tế hiển thị khi bạn đăng nhập tài khoản
                  học viên.
                </p>
              </div>

              <Link
                to={user ? ROUTES.SCHEDULE : ROUTES.LOGIN}
                className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                style={{
                  borderColor: 'var(--home-border-strong)',
                  color: 'var(--home-fg)',
                  backgroundColor: 'var(--home-surface-subtle)',
                }}
              >
                <span>{user ? 'Xem lịch lớp của tôi' : 'Đăng nhập xem lịch lớp'}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            {/* Asymmetric Editorial Magazine Grid: 7-col featured + 5-col stacked pair */}
            <div className="mt-8 grid gap-5 lg:grid-cols-12">
              <article
                className="group relative overflow-hidden rounded-2xl border lg:col-span-7"
                style={{ borderColor: 'var(--home-border)' }}
              >
                <img
                  src={FEATURED_DISCIPLINE.image}
                  alt={FEATURED_DISCIPLINE.alt}
                  width={960}
                  height={540}
                  loading="lazy"
                  className="aspect-[16/10] h-full w-full object-cover object-center lg:aspect-auto lg:min-h-[420px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
                    {FEATURED_DISCIPLINE.name}
                  </h3>
                  <p className="mt-1.5 max-w-[46ch] text-sm text-slate-200">
                    {FEATURED_DISCIPLINE.summary}
                  </p>
                </div>
              </article>

              <div className="grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
                {SECONDARY_DISCIPLINES.map((item) => (
                  <article
                    key={item.name}
                    className="relative overflow-hidden rounded-2xl border"
                    style={{ borderColor: 'var(--home-border)' }}
                  >
                    <img
                      src={item.image}
                      alt={item.alt}
                      width={800}
                      height={600}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover object-center lg:aspect-[16/9]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.01em] text-white">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">
                        {item.summary}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Gói thành viên — Live Public BE GET /api/v1/membership-packages */}
        <section
          id="goi-thanh-vien"
          aria-labelledby="packages-heading"
          className={cn(
            'scroll-mt-24 transition-colors duration-300',
            christmasEnabled && 'home-winter-snow',
          )}
          style={{ backgroundColor: 'var(--home-bg)' }}
        >
          <div className="mx-auto max-w-[1320px] px-6 py-12 lg:px-8 lg:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <div className="flex items-center gap-3">
                  {christmasEnabled && <FestiveSectionSeal icon={Gift} />}
                  <h2
                    id="packages-heading"
                    className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-3xl"
                    style={{ color: 'var(--home-fg)' }}
                  >
                    Gói thành viên đang mở bán
                  </h2>
                  {christmasEnabled && <FestiveHeadingRule />}
                </div>
                <p
                  className="mt-2 text-sm leading-relaxed sm:text-base"
                  style={{ color: 'var(--home-fg-muted)' }}
                >
                  {USE_MOCK_API
                    ? 'Danh mục gói mẫu đang hiển thị ở chế độ xem trước (Mock). Khi kết nối API thật, dữ liệu được đọc trực tiếp từ máy chủ.'
                    : 'Bảng giá được tải trực tiếp từ hệ thống SportCore. Giá và thời hạn được chốt rõ ràng tại thời điểm đăng ký.'}
                </p>
              </div>
              {packagesQuery.isSuccess && packages.length > 0 && (
                <p
                  className="text-sm font-medium tabular-nums"
                  style={{ color: 'var(--home-fg-subtle)' }}
                >
                  {packages.length} gói đang mở bán
                </p>
              )}
            </div>

            <div className="mt-8">
              {packagesQuery.isPending && (
                <div
                  role="status"
                  aria-live="polite"
                  className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
                >
                  <span className="sr-only">Đang tải danh sách gói thành viên</span>
                  {[1, 2, 3].map((slot) => (
                    <div
                      key={slot}
                      aria-hidden="true"
                      className="h-68 rounded-2xl border p-6"
                      style={{
                        borderColor: 'var(--home-border)',
                        backgroundColor: 'var(--home-surface)',
                      }}
                    />
                  ))}
                </div>
              )}

              {packagesQuery.isError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-300/60 bg-rose-50 px-5 py-4 text-rose-900"
                >
                  <div>
                    <p className="text-sm font-medium">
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
                <div
                  className="rounded-2xl border px-6 py-10 text-center"
                  style={{
                    borderColor: 'var(--home-border)',
                    backgroundColor: 'var(--home-surface)',
                  }}
                >
                  <p className="text-base font-medium" style={{ color: 'var(--home-fg)' }}>
                    Hiện chưa có gói thành viên nào đang mở bán
                  </p>
                  <p className="mt-2 text-sm" style={{ color: 'var(--home-fg-muted)' }}>
                    Bạn vẫn có thể tạo tài khoản học viên trước hoặc liên hệ quầy lễ tân để được tư
                    vấn gói tập sắp mở.
                  </p>
                </div>
              )}

              {packagesQuery.isSuccess && packages.length > 0 && (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {packages.map((pkg) => {
                    const isFeatured = pkg.id === highlightedPackageId && packages.length >= 2;
                    return (
                      <article
                        key={pkg.id}
                        className="flex flex-col justify-between rounded-2xl p-6 transition-colors duration-200"
                        style={{
                          backgroundColor: 'var(--home-surface)',
                          borderWidth: isFeatured ? '1.5px' : '1px',
                          borderStyle: 'solid',
                          borderColor: isFeatured
                            ? christmasEnabled
                              ? 'var(--home-holiday-gold)'
                              : 'var(--home-accent)'
                            : 'var(--home-border)',
                        }}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-lg font-medium" style={{ color: 'var(--home-fg)' }}>
                              {pkg.name}
                            </h3>
                            <span
                              className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium tabular-nums"
                              style={{
                                backgroundColor: 'var(--home-accent-soft)',
                                color: 'var(--home-accent-soft-fg)',
                              }}
                            >
                              {pkg.durationDays} ngày
                            </span>
                          </div>

                          <p
                            className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.02em] tabular-nums"
                            style={{ color: 'var(--home-fg)' }}
                          >
                            {formatCurrencyVND(pkg.price)}
                          </p>

                          {pkg.description && (
                            <p
                              className="mt-2.5 text-sm leading-relaxed"
                              style={{ color: 'var(--home-fg-muted)' }}
                            >
                              {pkg.description}
                            </p>
                          )}

                          <ul
                            className="mt-5 space-y-2 border-t pt-4 text-sm"
                            style={{
                              borderColor: 'var(--home-border)',
                              color: 'var(--home-fg-muted)',
                            }}
                          >
                            <li className="flex items-center gap-2.5">
                              <CalendarDays
                                className="h-4 w-4 shrink-0"
                                style={{ color: 'var(--home-accent-ink)' }}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="tabular-nums">
                                Hiệu lực {pkg.durationDays} ngày kể từ ngày kích hoạt
                              </span>
                            </li>
                            <li className="flex items-center gap-2.5">
                              <Check
                                className="h-4 w-4 shrink-0"
                                style={{ color: 'var(--home-accent-ink)' }}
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
                                className="h-4 w-4 shrink-0"
                                style={{ color: 'var(--home-accent-ink)' }}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Hóa đơn PDF phát hành ngay khi xác nhận thanh toán</span>
                            </li>
                          </ul>
                        </div>

                        <div className="mt-6">
                          <Link
                            to={packageActionRoute}
                            className={cn(
                              'inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-[background-color,transform] duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600',
                              isFeatured && 'home-cta-primary',
                            )}
                            style={
                              isFeatured
                                ? undefined
                                : {
                                    borderWidth: '1px',
                                    borderStyle: 'solid',
                                    borderColor: 'var(--home-border-strong)',
                                    backgroundColor: 'var(--home-surface-subtle)',
                                    color: 'var(--home-fg)',
                                  }
                            }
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

        {/* 5. Quy trình tham gia — Polished Equal-Column Centered ProgressStepper */}
        <section
          id="quy-trinh"
          aria-labelledby="journey-heading"
          className="scroll-mt-24 border-t transition-colors duration-300"
          style={{
            backgroundColor: 'var(--home-surface)',
            borderColor: 'var(--home-border)',
          }}
        >
          <div className="mx-auto max-w-[1320px] px-6 py-12 lg:px-8 lg:py-16">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                {christmasEnabled && <FestiveSectionSeal icon={Star} />}
                <h2
                  id="journey-heading"
                  className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.02em] sm:text-3xl"
                  style={{ color: 'var(--home-fg)' }}
                >
                  Bốn bước bắt đầu tập luyện
                </h2>
                {christmasEnabled && <FestiveHeadingRule />}
              </div>
              <p
                className="mt-2 text-sm leading-relaxed sm:text-base"
                style={{ color: 'var(--home-fg-muted)' }}
              >
                Tiến trình đăng ký, thanh toán và đặt lớp được ghi nhận đồng bộ theo trạng thái thật
                trong tài khoản học viên.
              </p>
            </div>

            <div
              className="mt-8 rounded-2xl border p-6 sm:p-8"
              style={{
                borderColor: christmasEnabled ? 'var(--home-border-strong)' : 'var(--home-border)',
                backgroundColor: 'var(--home-bg)',
              }}
            >
              <ProgressStepper
                ariaLabel="Quy trình tham gia tại SportCore"
                steps={onboardingSteps}
                orientation="responsive"
              />
            </div>
          </div>
          {christmasEnabled && <WinterHorizonTrim variant="footer" />}
        </section>
      </main>

      <footer
        className={cn(
          'border-t transition-colors duration-300',
          christmasEnabled && 'home-winter-snow-dark border-t-0',
        )}
        style={{
          backgroundColor: 'var(--home-footer-bg)',
          borderColor: 'var(--home-footer-border)',
        }}
      >
        {christmasEnabled && <div aria-hidden="true" className="home-festive-divider w-full" />}
        <div
          className="mx-auto flex max-w-[1320px] flex-col justify-between gap-4 px-6 py-8 text-sm sm:flex-row sm:items-center lg:px-8"
          style={{ color: 'var(--home-footer-muted)' }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="relative flex h-7 w-7 items-center justify-center rounded-md text-white"
              style={{
                backgroundColor: christmasEnabled ? '#1c4738' : 'var(--home-accent)',
                boxShadow: christmasEnabled
                  ? 'inset 0 0 0 1px rgba(198, 185, 160, 0.36)'
                  : undefined,
              }}
            >
              {christmasEnabled && (
                <SantaHatMark className="home-holiday-pop absolute -top-2 -left-1.5 h-3.5 w-4.5 -rotate-12" />
              )}
              <Dumbbell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span
              className="font-[family-name:var(--font-display)] font-semibold"
              style={{ color: 'var(--home-footer-fg)' }}
            >
              SportCore
            </span>
            <span style={{ color: 'var(--home-footer-subtle)' }}>·</span>
            <span className="text-xs" style={{ color: 'var(--home-footer-subtle)' }}>
              {christmasEnabled
                ? 'Hệ thống Quản lý Trung tâm Thể thao · Mùa lễ hội'
                : 'Hệ thống Quản lý Trung tâm Thể thao'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
            {HOME_NAV_SECTIONS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="transition-colors hover:opacity-80"
              >
                {item.label}
              </a>
            ))}
            {user ? (
              <Link to={ROUTES.DASHBOARD} className="transition-colors hover:opacity-80">
                Bảng điều khiển
              </Link>
            ) : (
              <>
                <Link to={ROUTES.LOGIN} className="transition-colors hover:opacity-80">
                  Đăng nhập
                </Link>
                <Link to={ROUTES.REGISTER} className="transition-colors hover:opacity-80">
                  Đăng ký
                </Link>
              </>
            )}
            <span className="tabular-nums" style={{ color: 'var(--home-footer-subtle)' }}>
              © 2026 SportCore
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
