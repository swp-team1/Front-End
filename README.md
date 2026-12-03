# Sports Center Management System — Front-End

Ứng dụng web Front-End (React 19 + TypeScript + Vite 6 + Tailwind CSS v4) cho dự án **Sports Center Management System (SWP391 – Team 1)**, kết nối với Back-End tại `swp-team1/Back-End`.

---

## 1. Yêu cầu môi trường (Prerequisites)

Cài đặt sẵn các công cụ sau trước khi kéo code và chạy dự án:
- **Node.js 24 LTS** (`24.x`). Phiên bản dùng chung được khai báo trong `.nvmrc` và `package.json` (`engines.node`).
- **npm** (đi kèm Node.js — nhóm **chỉ dùng `npm`**, không dùng `yarn` hoặc `pnpm`)
- **Git**

Nếu đã dùng `nvm` trên macOS hoặc Linux, chạy `nvm install` và `nvm use` tại thư mục repo. Trên Windows, chọn bản `24.x` từ [trang tải Node.js](https://nodejs.org/en/download) hoặc trình quản lý Node đang dùng.

Kiểm tra `node -v` trả về `v24.x` trước khi cài thư viện.
```bash
node -v
npm -v
git -v
```

---

## 2. Hướng dẫn kéo code & chạy FE từng bước (Getting Started)

### Bước 1: Clone repo và tạo nhánh làm việc từ `main`
```bash
git clone https://github.com/swp-team1/Front-End.git
cd Front-End
git checkout main
git pull origin main
```
> Khi bắt đầu làm tính năng mới hoặc sửa lỗi, tạo nhánh mới trực tiếp từ `main`:
> ```bash
> git checkout -b feat/<ten-tinh-nang>
> ```

### Bước 2: Tạo file `.env` từ `.env.example`
- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```

### Bước 3: Cấu hình chế độ chạy trong `.env`
- **Chạy độc lập không cần Back-End (Mock Mode — mặc định):**
  ```env
  VITE_API_BASE_URL=http://localhost:8080
  VITE_USE_MOCK=true
  ```
  Cho phép đăng nhập nhanh và chuyển đổi giữa 4 vai trò mẫu (`CENTER_MANAGER`, `COACH`, `RECEPTIONIST`, `MEMBER`) ngay trên giao diện.
- **Kết nối với Back-End chạy local:**
  ```env
  VITE_API_BASE_URL=http://localhost:8080
  VITE_USE_MOCK=false
  ```
  *(Đảm bảo Back-End đang chạy ở cổng `8080` với profile `dev` — BE đã cấu hình sẵn CORS cho `http://localhost:5173`.)*

### Bước 4: Cài đặt thư viện
```bash
npm ci
```
> Dùng `npm ci` khi thiết lập repo hoặc đồng bộ theo `package-lock.json`. Khi chủ động thêm hoặc nâng dependency, dùng `npm install` để cập nhật cả manifest và lockfile.

### Bước 5: Chạy dev server
```bash
npm run dev
```
Mở trình duyệt tại: **http://localhost:5173**

### Bước 6: Xử lý lỗi thường gặp
- **Quên tạo file `.env`:** Chạy lại lệnh copy ở Bước 2 rồi khởi động lại `npm run dev`.
- **Lỗi thiếu package / không tìm thấy module sau khi `git pull`:** Chạy lại `npm ci` bằng Node 24 LTS để cài đúng phiên bản trong `package-lock.json`.
- **Lỗi port `5173` đang bị chiếm (`Port 5173 is already in use`):** Tắt tiến trình Vite cũ đang chạy ở terminal khác (vì `vite.config.ts` đặt `strictPort: true` để khớp CORS của Back-End).

---

## 3. Scripts sử dụng trong dự án

```bash
npm run dev          # Chạy dev server tại http://localhost:5173
npm run typecheck    # Kiểm tra kiểu TypeScript (tsc -b --noEmit)
npm run lint         # Kiểm tra quy tắc ESLint
npm run test         # Chạy unit/component test (Vitest)
npm run build        # Build bản production (tsc -b && vite build)
npm run format       # Format code bằng Prettier
```

---

## 4. Quy tắc bắt buộc trên branch FE (Branch & PR Rules)

1. **Luồng nhánh (Branching Flow — chỉ dùng `main`):**
   - `main` (nhánh chính duy nhất, luôn giữ ổn định) ← `feat/<ten-tinh-nang>` hoặc `fix/<ten-loi>`. Không tạo nhánh `dev` phụ.
   - **Không push trực tiếp** lên `main`; mọi thay đổi phải làm trên nhánh riêng và mở **Pull Request (PR)** vào `main` để review và merge.
2. **Quy ước Commit (Conventional Commits):**
   - `feat(booking): them man hinh dat lop hoc`
   - `fix(auth): sua loi redirect khi het han token`
   - `chore(deps): cap nhat thu vien ...`
   - `refactor(...)`, `test(...)`, `docs(...)`
3. **Bắt buộc pass đủ 4 lệnh trước khi commit / mở PR:**
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```
4. **Tuân thủ kiến trúc module (`src/features/`):**
   - Không import chéo vào file nội bộ giữa các `features/*` (dùng chung đặt ở `src/shared/*`).
   - Không gọi `axios` hoặc `httpClient` trực tiếp trong component; đặt lời gọi API trong `features/<name>/api/` và React Query hooks trong `features/<name>/hooks/`.
   - Chi tiết hợp đồng API BE, 13 enums và hướng dẫn cho AI/Agent xem tại [AGENTS.md](./AGENTS.md).

---

## 5. Ràng buộc quản lý file khi push (Tránh lỗi cho thành viên khác)

### File / thư mục KHÔNG ĐƯỢC PUSH
- `node_modules/`
- `dist/`, `dist-ssr/`, `coverage/`
- `*.tsbuildinfo`
- `.env`, `.env.local`, `.env.*.local`
- `.vite/`, `.eslintcache`
- `*.log`, `npm-debug.log*`
- `.idea/`, `.vscode/*` *(trừ file cấu hình chia sẻ chung như `.vscode/extensions.json`)*
- `.DS_Store`, `Thumbs.db`
- `yarn.lock`, `pnpm-lock.yaml`

### File / thư mục BẮT BUỘC PUSH
- `package.json`, `package-lock.json`
- `.env.example`
- Các file cấu hình dự án: `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.prettierrc`, `.gitignore`, `index.html`
- Tài liệu dự án: `README.md`, `AGENTS.md`
- Toàn bộ mã nguồn trong `src/`

### Cách gỡ nhanh nếu lỡ commit nhầm file cấm
```bash
git rm -r --cached <duong-dan-file-hoac-thu-muc>
git commit -m "chore: remove accidentally tracked file"
```
*(Lệnh trên chỉ gỡ file khỏi Git, không xóa file cục bộ trên máy của bạn.)*
