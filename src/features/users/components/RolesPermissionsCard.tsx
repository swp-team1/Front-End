import { ArrowRight, Check } from 'lucide-react';
import { USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { useRolePermissions, useUpdateRolePermission } from '@/features/users/hooks/useUsers';
import type { PermissionAction } from '@/features/users/types';

interface RolesPermissionsCardProps {
  selectedRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  onManageRoles?: () => void;
  expanded?: boolean;
}

const ACTIONS: { key: PermissionAction; label: string }[] = [
  { key: 'view', label: 'Xem' },
  { key: 'create', label: 'Tạo' },
  { key: 'edit', label: 'Sửa' },
  { key: 'delete', label: 'Xóa' },
];

export function RolesPermissionsCard({
  selectedRole,
  onSelectRole,
  onManageRoles,
  expanded = false,
}: RolesPermissionsCardProps) {
  const { data: matrix, isLoading } = useRolePermissions(selectedRole);
  const updatePermission = useUpdateRolePermission();

  const totalPermissions = (matrix?.rows.length ?? 0) * ACTIONS.length;
  const enabledPermissions =
    matrix?.rows.reduce(
      (sum, row) =>
        sum + ACTIONS.reduce((rowSum, action) => rowSum + (row.permissions[action.key] ? 1 : 0), 0),
      0,
    ) ?? 0;

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Vai trò &amp; Phân quyền</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Kiểm soát quyền truy cập theo từng phân hệ và hành động.
          </p>
        </div>

        <select
          aria-label="Chọn vai trò phân quyền"
          value={selectedRole}
          onChange={(e) => onSelectRole(e.target.value as UserRole)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
        >
          {Object.values(UserRole).map((role) => (
            <option key={role} value={role}>
              {USER_ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full min-w-[420px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500">
              <th className="px-4 py-2.5 font-medium">Phân hệ</th>
              {ACTIONS.map((action) => (
                <th key={action.key} className="w-20 px-3 py-2.5 text-center font-medium">
                  {action.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {isLoading || !matrix ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-400">
                  Đang tải ma trận phân quyền...
                </td>
              </tr>
            ) : (
              matrix.rows.map((row) => (
                <tr key={row.moduleKey} className="transition hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-sm font-medium text-slate-700">
                    {row.moduleLabel}
                  </td>
                  {ACTIONS.map((action) => {
                    const checked = row.permissions[action.key];
                    return (
                      <td key={action.key} className="px-3 py-3 text-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`${row.moduleLabel} - ${action.label}`}
                          disabled={updatePermission.isPending}
                          onClick={() =>
                            updatePermission.mutate({
                              role: selectedRole,
                              moduleKey: row.moduleKey,
                              action: action.key,
                              enabled: !checked,
                            })
                          }
                          className={cn(
                            'inline-flex h-5 w-5 items-center justify-center rounded-md border transition',
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-slate-300 bg-white text-transparent hover:border-emerald-400',
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="text-slate-500">
          Đã bật <strong className="font-semibold text-slate-700">{enabledPermissions}</strong> /{' '}
          {totalPermissions} quyền
        </span>

        {!expanded && onManageRoles && (
          <button
            type="button"
            onClick={onManageRoles}
            className="inline-flex items-center gap-1 font-medium text-emerald-600 transition hover:text-emerald-700"
          >
            Quản lý vai trò
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
