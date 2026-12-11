import { MessageSquareText } from 'lucide-react';
import { EmptyState } from '@/shared/components/StateBlock';
import type { TrainingRecord } from '@/features/training/types';

interface RecordListProps {
  records: TrainingRecord[];
  emptyText: string;
  /** Dòng đầu của mỗi nhận xét, ví dụ tên giáo án hoặc mã hội viên. */
  heading: (record: TrainingRecord) => string;
}

export function RecordList({ records, emptyText, heading }: RecordListProps) {
  if (records.length === 0) return <EmptyState icon={MessageSquareText} title={emptyText} />;
  return (
    <ul>
      {records.map((record) => (
        <li key={record.id} className="border-t border-line py-4 first:border-0 first:pt-1">
          <p className="mb-1.5 font-bold break-words">{heading(record)}</p>
          <dl className="grid gap-1.5">
            {(
              [
                ['Kết quả', record.result],
                ['Nhận xét', record.coachComment],
                ['Tiến độ', record.progressNote],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="grid gap-x-4 sm:grid-cols-[96px_minmax(0,1fr)]">
                  <dt className="text-muted">{label}</dt>
                  <dd className="max-w-[75ch] break-words whitespace-pre-line">{value}</dd>
                </div>
              ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
