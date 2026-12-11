import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';
import { profileApi } from '@/features/profile/api/profileApi';
import type { ResetProfilePasswordRequest, UpdateProfileRequest } from '@/features/profile/types';

const profileKey = (userId?: number) => ['profile', userId] as const;

export function useMyProfile(userId: number | undefined) {
  return useQuery({
    queryKey: profileKey(userId),
    queryFn: userId === undefined ? skipToken : ({ signal }) => profileApi.getMine(userId, signal),
  });
}

export function useUpdateProfile(userId: number) {
  const queryClient = useQueryClient();
  const sessionId = useAuthStore((state) => state.sessionId);
  return useMutation({
    mutationFn: (payload: UpdateProfileRequest) => profileApi.updateMine(userId, payload),
    onSuccess: async (profile) => {
      if (useAuthStore.getState().sessionId !== sessionId) return;
      const queryKey = profileKey(userId);
      await queryClient.cancelQueries({ queryKey });
      const auth = useAuthStore.getState();
      if (auth.sessionId !== sessionId || auth.user?.id !== profile.id) return;

      queryClient.setQueryData(queryKey, profile);
      useAuthStore.setState({
        user: { ...auth.user, fullName: profile.fullName, phone: profile.phone },
      });
    },
  });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: profileApi.requestPasswordReset });
}

export function useResetPassword() {
  const navigate = useNavigate();

  return async (payload: ResetProfilePasswordRequest) => {
    const { sessionId } = useAuthStore.getState();
    await profileApi.resetPassword(payload);
    const session = useAuthStore.getState();
    if (session.sessionId !== sessionId) return;

    void session.logout();
    navigate(ROUTES.LOGIN, {
      replace: true,
      state: { successMessage: 'Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.' },
    });
  };
}
