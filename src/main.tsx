import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { useAuthStore } from '@/features/auth/store/authStore';
import '@/index.css';

// Phiên lấy lại từ sessionStorage được xác minh với BE trước khi hiển thị trang cần đăng nhập.
void useAuthStore.getState().restoreSession();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
