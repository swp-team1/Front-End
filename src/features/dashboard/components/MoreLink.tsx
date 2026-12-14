import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function MoreLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="text-link inline-flex min-h-8 shrink-0 items-center gap-0.5 text-sm">
      {children}
      <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
