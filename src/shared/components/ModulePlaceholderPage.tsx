import { Hammer } from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';
import { EmptyState } from '@/shared/components/StateBlock';

interface ModulePlaceholderPageProps {
  title: string;
  /** Trang này sẽ làm được gì, viết cho người dùng đọc. */
  description: string;
}

/** Trang đã có đường dẫn và phân quyền nhưng chưa làm giao diện. */
export function ModulePlaceholderPage({ title, description }: ModulePlaceholderPageProps) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={Hammer} title="Trang này đang được phát triển" className="py-24">
        {description}
      </EmptyState>
    </>
  );
}
