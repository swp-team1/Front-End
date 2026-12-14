import { PHOTOS } from '@/shared/constants/photos';
import { useThemeScope } from '@/shared/theme/themeStore';
import { cn } from '@/shared/utils/cn';
import { HomeFooter } from '@/features/home/components/HomeFooter';
import { HomeHero } from '@/features/home/components/HomeHero';
import { PackagesSection } from '@/features/home/components/PackagesSection';
import { HOME_NAV_SECTIONS, PublicHeader } from '@/features/home/components/PublicHeader';
import { useScrollSpy } from '@/features/home/hooks/useScrollSpy';

const SECTION_IDS = HOME_NAV_SECTIONS.map((s) => s.id);

/** Nội dung giới thiệu tĩnh: GET /api/v1/disciplines hiện yêu cầu đăng nhập nên khách chưa đọc được. */
const DISCIPLINES = [
  {
    name: 'Sức mạnh',
    text: 'Tạ đòn, tạ tay, kỹ thuật nền tảng.',
    photo: PHOTOS.kettlebell,
    position: 'object-[50%_25%]',
  },
  {
    name: 'Boxing & HIIT',
    text: 'Đấm bao, dây thừng, tăng sức bền.',
    photo: PHOTOS.battleRope,
    position: '',
  },
  {
    name: 'Yoga',
    text: 'Giãn cơ, giữ thăng bằng, hồi phục.',
    photo: PHOTOS.yoga,
    position: '',
  },
] as const;

const STEPS = [
  { title: 'Chọn gói', text: 'So giá, thời hạn và số buổi. Không cần tài khoản để xem.' },
  { title: 'Thanh toán', text: 'Quét mã qua PayOS hoặc trả tiền tại quầy lễ tân.' },
  {
    title: 'Đặt buổi tập',
    text: 'Xem lịch tuần, chọn giờ còn chỗ. Đổi ý thì hủy trước 12 giờ.',
  },
] as const;

export function HomePage() {
  useThemeScope('public');
  const { activeId, scrollToSection } = useScrollSpy(SECTION_IDS, 72);

  return (
    <div className="min-h-screen bg-canvas">
      <PublicHeader activeSectionId={activeId} onNavigateSection={scrollToSection} />

      <main>
        <HomeHero onViewPackages={() => scrollToSection('goi-thanh-vien')} />

        <section id="lop-hoc" aria-labelledby="classes-heading" className="home-section">
          <h2 id="classes-heading" className="home-heading">
            Chọn thứ bạn muốn giỏi hơn
          </h2>
          <div className="mt-10 grid auto-rows-[280px] gap-2 md:grid-cols-[1.35fr_1fr] md:grid-rows-[300px_300px]">
            {DISCIPLINES.map((item, index) => (
              <figure
                key={item.name}
                className={cn(
                  'group relative overflow-hidden bg-shell',
                  index === 0 && 'md:row-span-2',
                )}
              >
                <img
                  src={item.photo}
                  alt=""
                  loading="lazy"
                  className={cn(
                    'h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
                    item.position,
                  )}
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[rgb(5_7_8/.88)] to-transparent px-6 pt-18 pb-5 text-shell-content">
                  <h3 className="font-display text-[34px] leading-[1.1] font-extrabold">
                    {item.name}
                  </h3>
                  <p>{item.text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <PackagesSection />

        <section
          id="quy-trinh"
          aria-labelledby="journey-heading"
          className="grid bg-[#060708] text-shell-content md:grid-cols-2"
        >
          <img
            src={PHOTOS.backSquat}
            alt="Nữ vận động viên gánh tạ đòn, nhìn từ phía sau"
            loading="lazy"
            className="h-[360px] w-full object-cover object-[50%_20%] md:h-full md:min-h-[520px]"
          />
          <div className="px-[clamp(16px,5vw,80px)] py-[clamp(56px,7vw,112px)]">
            <h2 id="journey-heading" className="home-heading">
              Ba bước là vào tập
            </h2>
            <ol className="mt-8">
              {STEPS.map((step) => (
                <li key={step.title} className="border-t border-[#343b3f] py-5">
                  <h3 className="font-display text-[28px] leading-[1.15] font-extrabold">
                    {step.title}
                  </h3>
                  <p className="max-w-[44ch] text-[#b9c1bd]">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <HomeFooter onNavigateSection={scrollToSection} />
    </div>
  );
}
