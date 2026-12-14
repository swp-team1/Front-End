import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PageTitleSlotContext } from '@/shared/components/pageTitleSlot';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Nút hoặc tab nằm bên phải mô tả. */
  actions?: ReactNode;
}

/**
 * Tiêu đề trang. Trong khung app, <h1> được đưa lên thanh trên cùng (DashboardLayout cấp chỗ đặt
 * qua context); ngoài khung app thì hiện tại chỗ.
 */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  const slot = useContext(PageTitleSlotContext);
  const heading = <h1 className="page-title min-w-0 truncate max-md:text-[22px]">{title}</h1>;

  return (
    <>
      {slot && createPortal(heading, slot)}
      {(!slot || description || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            {!slot && heading}
            {description && <p className="max-w-[70ch] text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
    </>
  );
}
