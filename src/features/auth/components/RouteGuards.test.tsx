import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';
import { ProtectedRoute, RoleGuard } from '@/features/auth/components/RouteGuards';

describe('RouteGuards', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('redirects unauthenticated users to login', () => {
    render(
      <MemoryRouter initialEntries={[ROUTES.DASHBOARD]}>
        <Routes>
          <Route path={ROUTES.LOGIN} element={<div>Login View</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path={ROUTES.DASHBOARD} element={<div>Dashboard View</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Login View')).toBeInTheDocument();
  });

  it('redirects authenticated user without required role to 403', () => {
    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);

    render(
      <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
        <Routes>
          <Route path={ROUTES.FORBIDDEN} element={<div>Forbidden 403</div>} />
          <Route
            path={ROUTES.REPORTS}
            element={
              <RoleGuard allowedRoles={[UserRole.CENTER_MANAGER]}>
                <div>Manager Reports</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Forbidden 403')).toBeInTheDocument();
  });

  it('renders protected content for authorized role', () => {
    useAuthStore.getState().switchDemoRole(UserRole.CENTER_MANAGER);

    render(
      <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
        <Routes>
          <Route
            path={ROUTES.REPORTS}
            element={
              <RoleGuard allowedRoles={[UserRole.CENTER_MANAGER]}>
                <div>Manager Reports</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Manager Reports')).toBeInTheDocument();
  });
});
