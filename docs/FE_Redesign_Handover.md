# SportCore FE · Bàn giao nghiệm thu demo 16/12/2026

Mốc kiểm tra ngày 14/12 là [FE b025a39](https://github.com/swp-team1/Front-End/tree/b025a39b9f77585b06de1fd476ce553b3a4f7ae2) với [BE dev b4f15d5](https://github.com/swp-team1/Back-End/tree/b4f15d58e383b1b4c496e9a9a3e7d8b5ecae9a76). PR tổng hợp giữ nguyên mã chạy ở mốc này và bổ sung hai tài liệu. Sau khi merge, cả nhóm dùng `origin/main` để nghiệm thu. Tạm dừng phát triển tính năng. Tra cứu [file, hàm, endpoint và quy tắc nghiệp vụ](FE_Traceability.md#nghiem-thu).

## Đồng bộ và chạy FE

Dùng Node 24 LTS và npm. Chạy từ thư mục repository. Kiểm tra `git status --short --branch` trước. Nếu còn thay đổi cục bộ hoặc `main` đang mở ở worktree khác, giữ nguyên chỗ làm việc đó và dùng một checkout sạch. Nếu `--ff-only` báo phân kỳ, dừng để đối chiếu lịch sử.

```bash
git fetch origin
git switch main
git pull --ff-only origin main
git rev-parse HEAD
node -v
npm ci
```

Ở Windows CMD, dùng `cd /d D:\hochanh\SWP\Front-End` để chuyển cả ổ đĩa và thư mục. Khởi động BE thử nghiệm ở cổng 8080 trước khi chạy FE thật.

```bat
set "VITE_API_BASE_URL=http://localhost:8080"
set "VITE_USE_MOCK=false"
npm run dev
```

Trong PowerShell dùng các lệnh sau thay cho khối CMD.

```powershell
$env:VITE_API_BASE_URL = 'http://localhost:8080'
$env:VITE_USE_MOCK = 'false'
npm run dev
```

Mở địa chỉ Vite in ra, thường là http://localhost:5173. Để diễn tập UI bằng dữ liệu mẫu, đổi `false` thành `true` và khởi động lại Vite. Không dùng kết quả mock để xác nhận dữ liệu liên vai trò.

## Phạm vi và người kiểm tra

| Người kiểm tra | Phần đã tích hợp | Điều kiện nghiệm thu |
| --- | --- | --- |
| Minh | #15, #30 · môn, phòng, lớp, gói nhóm và PT, đăng ký và gia hạn, bàn giao quầy, hiển thị mục tiêu tập | Mỗi Member có tối đa một đăng ký chờ. Không cho giảm sức chứa dưới buổi sắp tới. Kiểm tra hai loại gói và giao diện của bốn vai trò. |
| Tường | #18–20, #27–28 và `bcc32ee` · Reports, Support, Schedule, Users, Audit Log, danh sách học viên | Lễ tân tạo được Member. Manager mở lại báo cáo và log thấy dữ liệu mới. HLV chỉ xem danh sách thuộc buổi được phép. Member thấy phiếu đã đóng. |
| Quý | #21–26, #29 và tích hợp · thanh toán, hóa đơn, Booking, trang chủ, giao diện chung, hồ sơ, thông báo, điểm danh, giáo án, bản đồ cơ, AI và PT | Kiểm tra ID gói thực trừ lượt, hoàn đúng một lần, chống thu trùng, phân quyền và dữ liệu liên vai trò. Không chuyển tiền thật khi demo. |

Nhánh cũ `fix/memberships-review-sync` có hai SHA riêng `c07c2cc` và `4232374`. Các hành vi khóa đổi hội viên, bàn giao URL/state và đồng bộ gói mock đã có ở #30. Không ghép lại hai commit cũ. Một số PR xếp chồng có thể vẫn mở vì đích là nhánh trung gian. Dùng `git merge-base --is-ancestor <head-sha> origin/main` để kiểm tra từng đầu nhánh. Mã thoát 0 xác nhận commit có trong lịch sử.

## Kịch bản nghiệm thu liên vai trò

1. Dùng dữ liệu thử nghiệm. Lễ tân tạo hội viên và đăng ký một gói nhóm. Kiểm tra Member thấy đúng mã đăng ký trên Dashboard, Membership và Payment.
2. Lễ tân đi từ Membership sang Payment. Xác nhận đúng người, gói và giá từ API. Chỉ thử thu tiền mặt mô phỏng nghiệp vụ trên cơ sở dữ liệu thử. Kiểm tra gói kích hoạt đúng ngày, có một hóa đơn, doanh thu và nhật ký đổi tương ứng.
3. Chọn lớp có chỗ, còn đủ thời gian hủy. Member đặt rồi lễ tân hủy hộ. Đổi chiều và so số lượt trước/sau. Booking thật đã mở cho cả hai vai trò sau xác minh BR25/BR26.
4. HLV xem danh sách và mục tiêu tập ở buổi được phân công. Thử lịch PT riêng. Học viên xem lịch sử cá nhân.
5. Member gửi yêu cầu hỗ trợ. Lễ tân nhận, xử lý, ghi kết quả rồi đóng. Mở lại Support bằng phiên Member và đối chiếu kết quả.
6. Khi có lỗi, ghi SHA FE/BE, vai trò, bước tái hiện, mã HTTP và mã bản ghi thử. Không đưa token, mật khẩu hoặc thông tin hội viên thật vào biên bản.

## Kết quả và giới hạn

- Ngày 14/12 trên Node 24.23.0, typecheck, ESLint, `git diff --check`, Vitest 376/376 trong mỗi chế độ và hai bản build đều đạt. Chrome mở trang chủ, đăng nhập và chuyển khách chưa xác thực từ Dashboard về đăng nhập ở cả hai bản build.
- E2E ngày 13/12 trên PostgreSQL 17 biệt lập đã kiểm tra các luồng trọng tâm ở cùng source. Vitest chế độ API dùng test double. Lượt chốt không chạy lại toàn bộ E2E, không kiểm chứng giao dịch PayOS production, email thật hoặc AI provider thật.
- **P1 BE** · Phòng 18 chỗ có buổi 10 chỗ vẫn có thể giảm còn 5 qua API. Giữ kiểm tra lịch trước khi lưu ở FE. BE cần bảo đảm ràng buộc cả khi có cập nhật đồng thời.
- **P2 BE** · Lọc ngày ở bốn API PT có thể trả 500 với SQLState `42P18`. Giữ lọc ngày phía client đến khi kiểm thử lại trên PostgreSQL. P1 và P2 đã được chấp nhận cho đợt nghiệm thu FE.
- **Theo dõi FE** · Một số test router phát sinh log XHR khi truy vấn số thông báo chưa đọc chưa được mock. Vite cảnh báo chunk JS trên 500 kB. Giữ nguyên chốt đối soát PayOS, không dựa vào callback để xác nhận đã trả tiền.

## Phục hồi nếu nghiệm thu phát hiện lỗi nghiêm trọng

Mốc trước tích hợp là `5433d3b65a741d469f790fe81194508a97c5e6c8`. Kiểm tra merge commit có cha thứ nhất đúng mốc này và cha thứ hai là đầu PR tổng hợp. Nếu phải lùi, tạo PR revert từ `origin/main` mới nhất sau khi được phê duyệt. Thay `MERGE_SHA` bên dưới bằng SHA merge thực tế.

```bash
git fetch origin
git show -s --format="%H %P" MERGE_SHA
git switch -c revert/sportcore-demo origin/main
git revert -m 1 MERGE_SHA
```

Kiểm tra lại thay đổi và chạy test, build cả hai chế độ trước khi gửi PR revert. Revert FE không khôi phục dữ liệu đã ghi trên BE. Không reset hoặc force push nhánh chung.

## Trước và sau

| Khu vực | Baseline | Redesign |
| --- | --- | --- |
| Trang chủ và Auth | Brand xanh, Auth split screen và vai trò demo | Phòng sắt, cam làm hành động chính, trang công khai luôn tối, Giáng sinh tách khỏi app. Auth giữ flow thật và demo mock. |
| Khung app | Header/sidebar và tokens cũ | App shell tối cố định, mobile drawer, lựa chọn Sáng/Tối/Hệ thống, tiêu đề trang theo outlet/shell. |
| Dashboard | Các con số demo dùng chung | Bốn layout theo role. Dùng API nguồn có thật theo quyền, xử lý loading/lỗi/empty theo từng khối. |
| Classes và Schedule | Danh mục và timetable từ #15/#20 | Giữ luồng CRUD/rule, thay grid theo giờ và lanes, mobile agenda. Chọn ô xem chi tiết, CTA riêng mới sang Booking. |
| Booking, Membership và Payment | UI module từ các PR nghiệp vụ | Giữ thành phần nghiệp vụ, màu/token mới. Checkout mở overlay từ thao tác trong app và mở nguyên trang khi đi thẳng URL. Staff reconciliation giữ enum và cờ BE. |
| Reports, Support, Users | Các PR đã có UI/API tương ứng | Panel/form/bảng và trạng thái theo theme, giữ dữ liệu API. Placeholder chung cho phần còn thiếu. |

## Quy ước bắt buộc

- Tài liệu design chính thức ở thư mục Phase 0 dùng chung. Giữ màu cam cho nút chính và điều hướng, xanh chỉ cho thành công/còn chỗ, chữ trên nút cam là token on-brand. Dùng semantic tokens `bg-canvas`, `bg-surface`, `bg-raised`, `border-line`, `text-content`, `text-muted`, `text-brand-ink`. Giữ focus nhìn rõ cả khi app Sáng nhưng sidebar tối.
- Big Shoulders Display cho tiêu đề ngắn/số, Be Vietnam Pro cho nhãn và nội dung. Số bảng dùng tabular, VND và thời gian Việt Nam.
- Công khai/Auth luôn tối. App dùng light/dark/system, key `sportcore_theme_mode`. Giáng sinh chỉ dùng công khai, key `sportcore_christmas_theme`. Dùng script `index.html` để áp trước render và cập nhật theo media preference.
- Dùng component sẵn có `Button, Modal, Tabs, Panel, Notice, StateBlock, PageHeader`. Modal giữ dialog, Esc, trả focus. Tabs cần bàn phím, aria-selected và liên kết panel khi có. Kiểm tra mobile drawer có inert khi mở và focus restore.
- API đặt trong feature api/hooks. Mỗi mode có nguồn riêng, mock hoặc stub không thay nguồn API thật. Giữ cache key theo Member/Viewer và prefix được checkout invalidate. Không thêm source gọi API trong view khi đã có client tương ứng.
- Giữ link trực tiếp, Back/Forward và F5 của checkout. Đóng overlay là điều hướng. Hủy PayOS là hành động nghiệp vụ riêng. Tôn trọng 202, `RECONCILIATION_REQUIRED`, `canRetryOnline`, `canPayOffline`. Không dùng query callback làm xác nhận trả tiền.

`DESIGN.md` · `Kiến trúc Phase 0` · [index.css](../src/index.css) · [shared/theme/themeStore.ts](../src/shared/theme/themeStore.ts) · [app/AppLayers.tsx](../src/app/AppLayers.tsx)


## Hồ sơ redesign ngày 11/12

Các ghi nhận dưới đây thuộc mốc redesign trước tích hợp. Dùng bảng nghiệm thu ở đầu tài liệu cho quyết định hiện tại.

<details>
<summary>Tra cứu bằng chứng review, phân công và quy trình Git cũ</summary>

## Trạng thái nhánh

Nhánh `feat/ui-redesign` dựa trên baseline `286882d`. Baseline là cây local ghép `origin/main 5433d3b` với bảy head dưới đây. Claude bàn giao 85 file tracked sửa/xóa và 44 file mới. Commit redesign chứa phần UI của Claude, các sửa sau review và hai tài liệu bàn giao. BE kiểm tra tại `origin/dev 9dbbe9a`.

| PR | Head trong baseline | Phạm vi và đầu mối |
| --- | --- | --- |
| [#15](https://github.com/swp-team1/Front-End/pull/15) | `7edc4dd` | Discipline, Room, SportClass · Minh (@TenHoiNgan) |
| [#18](https://github.com/swp-team1/Front-End/pull/18) | `689baee` | Reports API · Tường |
| [#19](https://github.com/swp-team1/Front-End/pull/19) | `c4892ed` | Support API · Tường |
| [#20](https://github.com/swp-team1/Front-End/pull/20) | `39ebc2e` | Schedule/ClassSession · Tường |
| [#21](https://github.com/swp-team1/Front-End/pull/21) | `335eeab` | Payment/reconciliation · Quý |
| [#22](https://github.com/swp-team1/Front-End/pull/22) | `6a88595` | Homepage/stepper · Quý |
| [#23](https://github.com/swp-team1/Front-End/pull/23) | `5cec00b` | Booking · Quý |

`origin/fix/memberships-review-sync` ở `4232374`, gồm `c07c2cc` và `4232374`. Hai commit chưa nằm trong baseline. `git merge-tree --write-tree 286882d origin/fix/memberships-review-sync` xác nhận conflict ở `src/mocks/paymentsMock.ts` và `src/shared/constants/routes.ts`. Redesign còn đụng trực tiếp `StaffCounterSubscriptionsPanel.tsx` mà Minh sửa. Đọc riêng hai hành vi mới của Minh, khóa đổi Member khi mutation đang chạy và đồng bộ subscription mock sau thanh toán. Bảo toàn đọc handoff bằng URL/route contract của Minh và khả năng xử lý state hợp lệ từ #21. Không lấy toàn bộ phiên bản một phía trong file có conflict.

## Module đã có UI và API nối

| Module | Đã có đường thật | Phần cần bàn giao tiếp |
| --- | --- | --- |
| Home/Auth | Catalog public, register/login/refresh/logout/forgot/reset | OTP, hồ sơ tự phục vụ và chốt phạm vi xác minh email |
| Dashboard | Data API theo bốn role, không dùng số gõ cứng ở chế độ thật | Coach roster, buổi hủy/HLV trong mini-week, queue Support đang xử lý, trạng thái lỗi phụ |
| Users | Users list/create Manager, role/status | Tạo Member trong UI lễ tân, chi tiết Member, xóa mềm theo Manager, audit thật, lỗi list và tab stale |
| Membership | Packages CRUD, gói Member/staff, mua và gia hạn | Tích hợp nhánh Minh, cancel subscription pending, báo trước hết hạn |
| Class/Schedule | CRUD danh mục, lịch lặp, sinh buổi, lớp tuần, hủy buổi/rule | Chốt update rule, tự sinh, RBAC roster, test phòng/HLV đồng thời |
| Booking | Lịch, lịch sử Member/staff, Member hủy thật | Real create và staff cancel đang guard ở FE. BE đã sửa BR06 và BR07. BR26, SCHEDULED theo ngày, RBAC staff cần quyết định và kiểm thử trước khi mở |
| Payment/Invoice | Giao dịch, checkout/return, PDF, Excel, trạng thái đối soát. #21 đã mở thu real cho Receptionist và cancel PayOS theo guard | Bài test sandbox cho bất định gateway và replay đồng thời, phối hợp lại handoff từ Membership |
| Reports/Support | Reports Manager và Support staff/member API | Số gói theo kỳ, occupancy theo buổi/lượt hủy, sửa contract quyền và state machine Support |
| Attendance/Training/Notifications/AI/Profile/Audit | Các endpoint BE được kiểm kê ở traceability. FE mới có route placeholder hoặc audit mock | Chưa hoàn thành màn nghiệp vụ, chưa tính tích hợp |

## Phát hiện theo mức độ

### Critical

Chưa thấy bằng chứng bypass phân quyền, xác nhận PAID từ callback URL hoặc mất dữ liệu. Số role route được kiểm tra được ghi ở mục kiểm thử.

### High

1. **Checkout render qua `UNSAFE_RouteContext` và quyết định overlay ở hai nơi** · đã sửa. Router có root wildcard dùng API công khai `useRoutes`, vẫn áp ProtectedRoute/RoleGuard. Một bộ chọn background hợp lệ, kiểm direct/malformed/role, bổ sung opener từ trang kết quả PayOS. Retry mock bỏ điều hướng nếu người dùng đã rời.
2. **Dashboard có thể mời trả tiền khi I/O lỗi hoặc dữ liệu trước modal đã cũ** · đã sửa. Yêu cầu đọc payment thành công, không hiện CTA khi đang refetch hoặc lỗi, hiện nút thử lại. Hai query key thuộc domain prefix để checkout invalidation cập nhật nền đang mounted.
3. **Xung đột nghiệp vụ Membership** · mở. Phải giải quyết route counter, đồng bộ mock activation và race đổi Member của nhánh Minh trước khi xin merge redesign. Đây là rủi ro Git thật đã xác nhận bằng merge-tree.
4. **Booking mở đủ nghiệp vụ** · mở riêng. BE có overlap, cutoff và thứ tự khóa mới. Vẫn còn guard FE, BR26 và kiểm scope trước khi mở. Người review không đổi policy.

### Medium

- **Menu app** · đã sửa focus trong drawer, Esc và restore focus, cách ly nội dung phía sau, tăng tương phản viền trên nền sidebar tối. Tab chia sẻ thêm Arrow/Home/End và tab stop theo selection.
- **Weekly Schedule** · đã sửa CTA dùng giờ bắt đầu, cập nhật cảnh báo hủy rule theo BE. Mock vẫn khác real khi hủy rule và chuỗi ID Schedule → Booking. Cần dùng chung fixture ở task riêng trước demo full flow mock.
- **Dashboard Manager** · đã sửa occupancy mock theo chính tuần và nhãn nhóm ngày, tránh CTA Support mock tới placeholder. Dashboard Member vẫn thiếu tên HLV/nhãn hủy trong tuần, Coach thiếu roster. Reports còn phần dữ liệu tính kỳ và Support còn case same-state.
- **Home mobile** · đã khôi phục menu theo section, đóng bằng Esc và trả focus. Thu gọn wordmark ở màn nhỏ để tránh tràn khi font đang tải. Kiểm bằng Chromium ở 320 và 390 px.
- **API validation và quyền** · Lễ tân tạo Member có BE nhưng chưa có UI, xóa user chỉ Manager. BR26, audit, end-to-end provider và OTP là backlog riêng, không trộn vào redesign.

### Low

- Một số hero/seasonal dùng mã màu trực tiếp và một số component Home đọc store Auth nội bộ. Để lại trong backlog tinh chỉnh sau khi merge các nguồn nghiệp vụ.
- Một số nhóm tab chưa có `tabpanel` liên kết như Classes, và test Home còn thiếu live system-theme. Đã giữ assertion route/RBAC và bổ sung kiểm hành vi keyboard, state background sai, payment query lỗi. Các thay đổi assertion CTA lịch và bỏ công tắc màu công khai theo thiết kế chốt.
- Vite báo chunk chính trên 500 kB. Dùng bundle analysis trước khi tách chunk theo module.

## Phân công đề xuất và acceptance criteria

| Đầu mối | Nhiệm vụ | Chấp nhận khi |
| --- | --- | --- |
| Minh + Quý | Tách PR sync Membership, đối chiếu `StaffCounterSubscriptionsPanel.tsx`, `usePayments.ts`, `membershipsMock.ts`, `paymentsMock.ts`, `routes.ts` | Chọn A rồi đổi sang B trong lúc mutation không gắn gói A cho B. Route/handoff quan sát đúng. Thanh toán mock cập nhật subscription mock và dữ liệu query, real không gọi mock. |
| Minh + BE Class | #15 và ràng buộc catalog | Hạ sĩ số từ 10 xuống 1 khi buổi tương lai có 2 người bị từ chối hoặc tuân hợp đồng BE mới; ngừng danh mục đúng PRD. |
| Tường + BE Schedule | #20, gìn giữ timetable mới và tích hợp với booking | Manager hủy rule đúng scope, booking tương lai chuyển CANCELLED và hoàn đúng một lượt, Coach/Member xem đúng lịch. Tablet/mobile không tràn document, bàn phím chọn được ca. |
| Tường + BE Users/Auth | Users #1 và các endpoint profile/audit/OTP | Lễ tân chỉ tạo Member, xem chi tiết đúng role. DELETE lễ tân bị 403. Manager lọc audit thật. Cùng chốt OTP có nằm trong UC01. |
| Tường + BE Reports/Support | #18/#19 bổ sung dữ liệu và state machine | Báo cáo khớp kỳ/chỉ PAID, có occupancy từng buổi. Hai staff đổi một ticket không làm mất note. Lỗi API không hiện như rỗng. |
| Quý + BE Payment/Booking | #21/#23, E2E trên BE đã ghim và cập nhật guard ở nhánh riêng | HTTP 202/đối soát không sinh giao dịch lặp. Hủy link, timeout/late webhook kiểm sandbox. Booking chặn trùng giờ và cả hai actor hủy quá hạn bị từ chối; chọn gói BR26 đúng trước mở ghi. |
| Chưa giao FE + Thái/Đạt BE | Attendance, Training, Notifications, Profile, AI, roster | Từng feature có UI thật, quyền theo owner và các case lỗi. Tracker chốt must-have Coach roster/tiểu sử và Optional Flow 4–6 trước khi chia việc. |

## Trình tự Git để tiếp tục

1. Giữ worktree redesign hiện tại. Chụp trạng thái và chạy `git diff --check` trước bất kỳ bước nào có ghi Git. Không đổi branch tại worktree dirty. Sau khi được duyệt, tạo commit chỉ thuộc redesign từ baseline cố định và để lại một ref dễ đối chiếu.
2. Xử lý #15 → #20 → #23 theo dependency. #18 và #19 có thể xét/song song. #21 và #22 độc lập với catalog, nhưng nên có trên main trước khi đồng bộ phần redesign chung. Ghim lại SHA lúc thực hiện.
3. Tách `fix/memberships-review-sync` của Minh/đưa lên main qua PR được duyệt. Giải quyết ba file nêu ở trên theo hợp đồng, giữ cả reconciliation #21 và mock sync của Minh. Chạy bộ Membership/Payment ở hai chế độ.
4. Từ main đã nhận PR nền, tạo nhánh sạch. Kiểm tra `git diff --name-status <BASELINE>..<REDESIGN_COMMIT>` và replay **chỉ** các commit redesign sau `286882d` bằng cherry-pick hoặc `rebase --onto` trên nhánh mới. Không replay bảy merge commit local của `demo/integrated-all-prs`. So sánh diff thật với baseline để bảo toàn code mới của từng owner.
5. Rerun typecheck, lint, tests, dual build và browser checks. Chụp đường Checkout Reselect/Esc/F5 và quy tắc real. Mở PR sau khi nhóm xác nhận. Không tích hợp bằng cách copy/ghi đè cả thư mục.

## Bằng chứng kiểm thử

- **Trước khi sửa độc lập.** Typecheck, lint 0 warnings, dual build và Vitest 261/261 ở mỗi chế độ.
- **Sau khi sửa độc lập.** Typecheck, lint 0 warnings, dual build và Vitest 262/262 ở mỗi chế độ. Vitest API có fixture/stub theo test, có log môi trường giả lập ở một số ca, và không đại diện cho mọi endpoint E2E.
- **Mock trên Chromium.** Kiểm bốn vai trò qua 320/390/1024/1440 px, Home Giáng sinh, menu section, focus bàn phím, dashboard và lịch. Chuyển System sáng/tối trực tiếp và xác nhận Giáng sinh chỉ có ở public. Đây là các ca mục tiêu, không phải lượt lặp 114 trang.
- **API thật trên Chromium.** BE Spring đúng 9dbbe9a và PostgreSQL 17 tạo mới. Đăng nhập bốn role. Kiểm Users, Classes, Schedule, Membership, Booking, Payment, Reports và Support theo vai trò. Guard Reports chặn ba role ngoài Manager. Member hủy chỗ được hoàn một lượt. Kiểm overlay Esc, focus, F5, Forward và không POST khi mở/đóng. Seed tiền mặt giả trong DB riêng để có invoice/payment fixture. Không yêu cầu gateway PayOS hoặc email thật.
- **Các giới hạn.** Chưa kiểm giao dịch PayOS, timeout/late webhook với gateway, OTP/SMTP và chưa chạy E2E toàn bộ màn hình. Vite vẫn cảnh báo kích thước chunk. Impeccable có một cảnh báo viền trạng thái ở SessionDetailPanel, giữ nguyên nhấn thị giác của thiết kế đã duyệt.
- **Log.** Log và ảnh kiểm thử được lưu ngoài repository. Kết quả được ghi ở trên và trong Draft PR.


</details>
