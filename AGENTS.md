# AGENTS.md — Sports Center Management System (Front-End)

## 1. Project Overview & Mission
- **Project:** Sports Center Management System (SWP391 – Team 1)
- **Repositories:**
  - Front-End: `swp-team1/Front-End` (this repository)
  - Back-End: `swp-team1/Back-End` (Spring Boot 4.2, Java 17, PostgreSQL 17, port `8080`)
- **Domain Roles (`UserRole` — synced verbatim with BE enum):**
  - `MANAGER` — Quản lý trung tâm
  - `COACH` — Huấn luyện viên
  - `MEMBER` — Học viên / Thành viên
  - `RECEPTIONIST` — Nhân viên lễ tân

### Business Flows & 1-to-1 Feature Mapping
| Priority | Flow | Scope | `src/features/` Modules |
|---|---|---|---|
| **Must-have** | Flow 1: User & Membership Management | Auth, users, RBAC, packages, subscriptions/renewals, audit logs | `auth`, `users`, `memberships` |
| **Must-have** | Flow 2: Class Booking & Schedule Management | Disciplines, rooms, classes, coach assignment, schedule, booking/cancel | `classes`, `schedule` |
| **Must-have** | Flow 3: Payment & Report Management | Payments, invoices (print/export), support requests, manager analytics | `payments`, `reports`, `support` |
| **Nice-to-have** | Flow 4: Training & Attendance Management | Front-desk check-in, session attendance, training plans/records, notifications | `attendance`, `training`, `notifications` |
| **Nice-to-have** | Flow 5: AI Workout Recommendation (Coach) | AI-generated workout suggestions based on member goal & history | `ai` |
| **Nice-to-have** | Flow 6: AI Assistant (Member) | AI Q&A about schedules, workouts, and center services | `ai` |

---

## 2. Tech Stack & Commands
- **Package Manager:** `npm` only (do NOT use `yarn` or `pnpm`).
- **Core:** Vite 6 + React 19 + TypeScript (`strict: true`), dev server on `http://localhost:5173`.
- **Routing:** React Router v7 (`ProtectedRoute`, `GuestOnlyRoute`, `RoleGuard`).
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react`.
  - **SportCore Color Convention:** Black–orange "Phòng sắt" theme. Use the semantic tokens defined in `src/index.css` (`bg-brand`, `text-brand-ink`, `bg-canvas`, `bg-surface`, `bg-raised`, `border-line`, `text-content`, `text-muted`, `ok`/`warn`/`danger`/`info`) and the shared `.btn`, `.field` classes. Do NOT use raw palette classes (`emerald-*`, `slate-*`, `indigo-*`). Green (`ok`) means a good status only. Public and auth pages are always dark; the signed-in area supports Light/Dark/System.
- **State & Data:** Axios + TanStack Query v5 + Zustand v5.
- **Forms & Validation:** React Hook Form + Zod.
- **Testing & Quality:** Vitest + React Testing Library, ESLint 9, Prettier.

```bash
npm run dev          # Start Vite dev server at http://localhost:5173
npm run typecheck    # tsc -b --noEmit
npm run lint         # eslint .
npm run test         # vitest run
npm run build        # tsc -b && vite build
```

---

## 3. Directory Architecture & Boundary Rules
```text
src/
├── app/                 # App entry, Router, Providers, Role-based Dashboard Layout & navigation
├── features/            # Domain modules aligned 1-to-1 with BE modules
│   ├── auth/            # Login, register, forgot password, auth store, route guards
│   ├── dashboard/       # Role-specific overview & quick metrics
│   ├── users/           # Members, coaches, staff, RBAC, audit logs (Flow 1)
│   ├── memberships/     # Packages & subscriptions/renewals (Flow 1)
│   ├── classes/         # Disciplines, rooms, classes, coach assignment (Flow 2)
│   ├── schedule/        # Schedule calendar, class booking & cancellation (Flow 2)
│   ├── payments/        # Payments & invoice print/export (Flow 3)
│   ├── reports/         # Manager analytics & revenue charts (Flow 3)
│   ├── support/         # Receptionist support tickets (Flow 3)
│   ├── attendance/      # Front-desk check-in & session attendance (Flow 4)
│   ├── training/        # Training plans, assignments, session records (Flow 4)
│   ├── notifications/   # User notifications (Flow 4)
│   └── ai/              # Coach workout recommendations & Member AI assistant (Flow 5–6)
├── shared/
│   ├── api/             # Axios instance, interceptors, unwrapApiResponse
│   ├── components/      # Reusable UI components
│   ├── constants/       # Route paths, 13 BE-synced enums
│   ├── types/           # ApiResponse<T>, FieldErrorDetail, PaginatedData<T>, ApiClientError
│   └── utils/           # cn(), VND currency, UTC <-> Asia/Ho_Chi_Minh date formatters
├── mocks/               # Typed mock handlers/data when VITE_USE_MOCK=true
└── test/                # Vitest setup
```

**Strict Boundary Rules:**
- Features may import from `src/shared/*`, never from another feature's internal files.
- Keep all API calls inside `features/<name>/api/` and TanStack Query hooks inside `features/<name>/hooks/`. UI components must never call `axios` or `httpClient` directly.
- Never use `any`; define explicit DTO interfaces or Zod schemas.

---

## 4. Back-End API Contract (Mandatory)
- **Base URL:** `import.meta.env.VITE_API_BASE_URL` (default `http://localhost:8080`).
- **Swagger / OpenAPI:** `http://localhost:8080/swagger-ui.html` and `/v3/api-docs` (BE `dev` profile).
- **Standard Response Envelope:** `ApiResponse<T>` (`code`, `message`, `data`, `errors?: FieldErrorDetail[]`).
- **Validation Mapping:** Map `errors[]` (`{ field, message }`) directly to React Hook Form fields via `setError`.
- **Authentication:** Stateless JWT (`Authorization: Bearer <token>`), `withCredentials: true`, handle `401` refresh rotation / session clear and `403` Access Denied (`/403`) view.
- **Timezone & Dates:** BE persists `TIMESTAMPTZ` columns in `UTC` (format with `formatDateTimeVN` / `formatDateVN` into `Asia/Ho_Chi_Minh`), while timezone-less `DATE`/`TIME` columns (`session_date`, `start_time`, `end_time`, `start_date`, `end_date`, `due_date`) must use `formatLocalDate` / `formatLocalTime` in `src/shared/utils/format.ts` to avoid off-by-one-day shifts.
- **Enums:** Keep `src/shared/constants/enums.ts` strictly synced with `Back-End/.../common/enums/*.java` (13 enums: `UserRole`, `AccountStatus`, `SubscriptionStatus`, `ClassSessionStatus`, `BookingStatus`, `BookingCreditStatus`, `PaymentMethod`, `PaymentStatus`, `AttendanceStatus`, `TrainingPlanStatus`, `NotificationType`, `SupportRequestStatus`, `AIMessageSenderType`).
- **Payment Result Routes:** Online payment is VietQR via SePay (BE `606dabc`); SePay does not redirect the browser back. `/payments/return` and `/payments/cancel` stay registered in `src/shared/constants/routes.ts` and `src/app/router.tsx` as result pages (FE navigates with `?paymentId=`; legacy PayOS links with `?orderCode=` still open). The URL is never proof of payment: only the status returned by `GET /payments/{id}` counts.

---

## 5. Parallel Development & Mock Mode
- Controlled by `VITE_USE_MOCK=true|false` in local `.env`.
- While a BE endpoint is not ready, provide typed mocks returning `ApiResponse<T>` inside `src/mocks/` and route calls through `features/<name>/api/`. Never hardcode mock arrays directly in page components.

---

## 6. AI/Agent Security & Git Hygiene Guardrails (Mandatory)
- **Never create, edit, stage, or commit sensitive/local env files** (`.env`, `.env.local`, `.env.*.local`) or hardcode secrets/credentials in code. Only update `.env.example` when introducing new `VITE_*` variables.
- **Never commit auto-generated, cache, build, or IDE files** into git: `node_modules/`, `dist/`, `dist-ssr/`, `coverage/`, `*.tsbuildinfo`, `.vite/`, `.eslintcache`, `*.log`, `npm-debug.log*`, `.idea/`, `.vscode/*`, `.DS_Store`, `Thumbs.db`, `yarn.lock`, `pnpm-lock.yaml`.
- Keep `package.json` and `package-lock.json` synced when adding or removing dependencies via `npm`.
- Follow team branch & commit conventions documented in `README.md` (`main` <- `feat/*` or `fix/*` via Pull Request; no `dev` branch, never push directly to `main`, Conventional Commits).

---

## 7. Verification Checklist Before Completing Any Task
Always run and pass all 4 commands before finishing a task or opening a PR:
1. `npm run typecheck`
2. `npm run lint`
3. `npm run test`
4. `npm run build`
