# Bàn giao FE: PayOS → SePay VietQR

- Nhánh: `feat/fe-sepay-vietqr`, tách từ `main` `9377031`, làm trong bản sao cô lập `D:\hochanh\SWP\Front-End-wt-sepay`. Không đụng `Front-End`, `Back-End*` và các worktree khác; không push, không PR, không sửa BE.
- Hợp đồng BE đối chiếu: `origin/dev` `606dabc` ("feat(payment)!: replace PayOS with SePay VietQR gateway"), đọc trực tiếp từ git và kiểm chứng lại bằng BE chạy cô lập (§4).
- **Cập nhật vòng 2 (17/12/2026):** review độc lập kết luận REQUEST CHANGES; các lỗi phía FE (P1 ×2, P2 ×2, P3 ×1) đã sửa kèm regression test, lỗi phía BE vẫn mở. Xem §7. Các mục §3–§5 bên dưới đã cập nhật theo vòng này.
- Nguyên tắc: chỉ BE (webhook SePay có `Authorization: Apikey`) mới đổi `PENDING → PAID`. FE chỉ đọc `GET /payments/{id}`; không có đường nào để giả lập thanh toán thành công ở chế độ API thật.

## 1. Đối chiếu hợp đồng PayOS cũ và SePay mới

| Hạng mục | PayOS (BE `a39ce43`) | SePay (BE `606dabc`) | Tác động lên FE |
|---|---|---|---|
| Cổng | `PayosGateway`, `PaymentProvider` = `PAYOS` (+ `VNPAY` đã bỏ ở V5) | `SePayGateway`, `PaymentProvider` = `SEPAY` | `PaymentProvider = 'SEPAY'`; `provider` rỗng = giao dịch cũ |
| Tạo thanh toán | `POST /payments/online/checkout`, trả `checkoutUrl` tới `pay.payos.vn` | Cùng endpoint, 201 kèm `checkoutUrl = https://qr.sepay.vn/img?acc=&bank=&amount=&des=DH{id}&template=compact`; 202 nếu PENDING mà chưa có URL | Không chuyển hướng sang cổng nữa: hiển thị QR + thông tin chuyển khoản ngay trong FE |
| Dữ liệu ngân hàng | Nằm trên trang PayOS | `PaymentResponse` **không có** ngân hàng, số tài khoản, tên chủ TK, nội dung | FE tách từ `checkoutUrl` (parse chặt + đối chiếu số tiền/mã giao dịch) |
| Nội dung chuyển khoản | `orderCode` | `DH{paymentId}`; `transactionReference` = `DH{id}` khi tạo, đổi thành mã ngân hàng sau webhook | Hiển thị và sao chép `DH{id}` |
| Idempotency | `idempotencyKey` ≤150 | Như cũ; phát lại cùng key trả cùng giao dịch (201); khác key khi đang PENDING → 409 | Key xác định `sepay-sub-{subId}-attempt-{n}` thay `payos-sub-*` |
| Xác nhận tiền | Webhook `POST /payments/payos/webhook`, chữ ký HMAC, ACK `{code:"00"}` | `POST /payments/sepay/webhook` (và `/api/sepay/webhook`), `Authorization: Apikey`, khớp `DH{id}` + số tiền chính xác (sai → 409), idempotent theo mã tham chiếu ngân hàng; trả `{"success":true}` | FE không gọi webhook; chỉ poll `GET /payments/{id}` mỗi 3 giây |
| Quay lại sau thanh toán | PayOS redirect về `/payments/return?orderCode=` và `/payments/cancel` | SePay **không redirect** | `/payments/return` & `/payments/cancel` còn là trang kết quả do FE tự điều hướng (`?paymentId=`); vẫn mở được link `?orderCode=` cũ; URL không bao giờ là bằng chứng thanh toán |
| Trạng thái | PENDING, RECONCILIATION_REQUIRED, PAID, FAILED, REFUNDED | Giữ nguyên 5 trạng thái, **không có** CANCELLED/EXPIRED | "Đã hủy"/"Hết hạn" suy từ `FAILED` + `cancelledAt` / `failureReason="Payment expired"`, giống nhau ở mock và API thật |
| Hủy | Gọi PayOS đóng link, 502 nếu cổng chưa xác nhận | `POST /payments/{id}/cancel` chỉ với PENDING → `FAILED`, `cancelledAt`, `failureReason="Cancelled"`; hủy lại → 409. SePay không thu hồi được QR | Bật hủy; cảnh báo không hủy nếu đã chuyển khoản |
| Hết hạn | Cổng PayOS đóng link | Job mỗi 5 phút, hạn 15 phút → `FAILED` + `"Payment expired"`; webhook **không** kiểm `expiresAt` | Countdown theo `expiresAt`; chạm mốc thì **ẩn QR + nút sao chép + lời mời quét**, đọc lại BE và tiếp tục poll, không tự gán "Hết hạn" |
| Tiền đến muộn | Webhook muộn → đối soát | Webhook trên giao dịch đã đóng → `RECONCILIATION_REQUIRED`, `failureReason` chứa "Late SePay confirmation received; refund required", `canRetryOnline=false` | Khóa tạo QR/thu quầy; hướng dẫn đối soát cho Member và Manager |
| Cờ cho FE | `canRetryOnline`, `canPayOffline` | Như cũ (`canRetryOnline` = ONLINE và (PENDING hoặc FAILED) và không đối soát) | Chỉ tạo QR mới khi `canRetryOnline === true` |
| Lỗi | Tiếng Anh | Tiếng Anh (409/502/503…) | `localizePaymentError` + `localizeFailureReason` |
| Cấu hình | PayOS client/api/checksum | `app.sepay.*`: bank, số TK, API key; chưa cấu hình → 503 "SePay is not fully configured" | Thông báo Việt, gợi ý thu tại quầy |
| Dữ liệu cũ (migration V6) | — | Giao dịch PayOS: `provider = NULL`; PENDING cũ → `RECONCILIATION_REQUIRED`; FAILED giữ nguyên | Nhãn "PayOS (cũ)"/"VNPAY (cũ)", chỉ hiển thị lịch sử, không mở lại link, không tạo QR từ giao dịch cũ |
| Thông báo BE (tiếng Anh) | "A late PayOS payment…" | "A late SePay payment…", "…has no supported gateway", "…pending when its gateway was replaced" | Thêm mẫu dịch trong `notificationView.ts` |

## 2. Thay đổi chính

Danh sách đầy đủ trong `changed-files.txt` (kèm trong gói bàn giao). Theo nhóm:

- **Lõi payments:** `sepayCheckout.ts` (đổi tên từ `payosCheckout.ts`: parse/đối chiếu `checkoutUrl`, nhận diện cổng, idempotency key), `checkoutState.ts` (suy màn hình checkout thuần từ dữ liệu BE), `paymentErrors.ts` (Việt hóa lỗi và `failureReason`), `copyToClipboard.ts`, `paymentStatus.ts`, `types.ts`, `paymentWritePolicy.ts`, `api/paymentsApi.ts` (`createSePayCheckout`), hooks.
- **UI:** `RealSePayCheckout.tsx` (từ `RealPayosCheckout.tsx`), `SePayQrPanel.tsx`, `CopyButton.tsx`, `SePayCancelDialog.tsx` (từ `PayosCancelDialog.tsx`), `PaymentCheckoutPage`, `PaymentResultPage`, `MemberPaymentsApiView`, `StaffPaymentDetails`, `TransactionsView`, `PaymentStatusBadge`, `PaymentFlowStepper`. Dùng token màu và `.btn` hiện có; QR luôn nền trắng ở dark mode; không thêm thư viện.
- **Mock:** `mocks/paymentsMock.ts` theo đúng hợp đồng SePay (`DH{id}`, hủy đặt `cancelledAt`, hết hạn đặt `failureReason`); QR minh họa không tải ảnh ngoài.
- **Thông báo:** `notificationView.ts`. **Wording:** dashboard, trang chủ, footer, quầy.
- **Giữ nguyên:** thu tại quầy, bàn giao Membership (`/payments/subscriptions/:id/checkout`, query key `['subscriptions']`), hóa đơn PDF, xuất Excel.
- **Docs:** `FE_Traceability.md` (§14 mới + ghi chú ở §0/§4 + sửa liên kết file đã đổi tên), `AGENTS.md` (đoạn route kết quả), `ProgressStepper.md`.
- Không còn dependency PayOS trong `package.json`. Chuỗi "PayOS" còn lại chỉ để nhận diện và hiển thị lịch sử cũ.

## 3. Hành vi theo trạng thái (API thật)

| Tình huống | FE hiển thị |
|---|---|
| Chưa có giao dịch | "Tạo mã QR thanh toán" (đọc lại gói và giao dịch ngay trước khi POST) |
| Đang tải / lỗi đọc lịch sử gói hoặc danh sách giao dịch | **Không hiện QR**, không sao chép, không tạo mới; "Đang kiểm tra lịch sử giao dịch của gói…" hoặc "Chưa kiểm tra được…" và tự thử lại mỗi 3 giây |
| PENDING, URL hợp lệ, lịch sử đã xác minh | QR 260–280px, ngân hàng, số TK, số tiền, nội dung (mỗi dòng có nút sao chép), countdown, nút hủy; poll 3 giây |
| 202 / PENDING chưa có URL | "Chưa nhận được mã QR", nút "Thử lại lấy mã QR" dùng cùng key |
| Lỗi mạng khi tạo | Thông báo Việt, thử lại cùng key (BE phát lại, không tạo trùng) |
| Lỗi mạng khi poll | Giữ nguyên QR, banner "Đang mất kết nối", không đổi trạng thái |
| 409 do tab khác | Đồng bộ lại, hiện QR của tab kia, không báo lỗi thừa |
| Chạm `expiresAt` | Ẩn QR và thông tin chuyển khoản, cảnh báo "đừng chuyển khoản", đọc lại BE đúng 1 lần và vẫn poll |
| Danh sách và chi tiết báo trạng thái khác nhau cho cùng giao dịch | Bản "tiến xa hơn" thắng (PENDING < FAILED < RECONCILIATION_REQUIRED < PAID), ẩn QR nếu một nguồn đã đóng, đọc lại cả hai |
| Gói có khoản cần đối soát và một phiên PENDING khác | Ưu tiên đối soát ở checkout, banner và panel chi tiết; không có "Tiếp tục thanh toán" / "Tạo mã QR mới" |
| FAILED + `cancelledAt` / "Payment expired" | "Đã hủy" / "Hết hạn"; nút tạo QR mới nếu `canRetryOnline` |
| RECONCILIATION_REQUIRED | Khóa mọi thao tác trả tiền, hướng dẫn "không chuyển khoản lại" |
| PAID | Tự chuyển sang kết quả có hóa đơn và tải PDF |
| URL lạ hoặc lệch số tiền/mã | Chặn QR ("không hợp lệ"), không cho trả tiền |
| Giao dịch PayOS/VNPAY cũ | Chỉ lịch sử, nhãn "(cũ)", không mở lại; nếu đã đóng thì chỉ mời tạo QR mới khi cả gói không còn khoản đang chờ/đối soát |

## 4. Kết quả kiểm thử

### Đã chạy và đạt

| Kiểm tra | Kết quả |
|---|---|
| `tsc -b --noEmit` | 0 lỗi |
| `eslint .` | 0 lỗi, 0 cảnh báo |
| Prettier (các file đã đổi) | Đạt. Lưu ý: bản làm việc trên Windows là CRLF (`autocrlf`), kiểm bằng `--end-of-line auto` |
| `vitest run --maxWorkers=2` | **57/57 file, 455/455 test** (cả `VITE_USE_MOCK=false` lẫn mặc định). Vòng 1: 415; vòng 2 thêm 22; vòng 3 thêm 18 |
| `npm run build` và `vite build` với `VITE_USE_MOCK=false` | Đạt; bundle API thật **không** chứa chuỗi của `paymentsMock` |
| Test mới/viết lại | `PaymentPhase2Checkout` (39 ca: hàm thuần, QR, retry cùng key, 202, 409, 503, hủy → tạo lại attempt-2, hết hạn, đối soát, PAID, mất mạng khi poll, URL lạ/lệch, giao dịch PayOS cũ), `checkoutState`, `paymentErrors`, `SePayQrPanel`/`CopyButton`, `notifications` |
| Hồi quy | Payments, Membership, Authentication, Dashboard nằm trong 455 test trên |
| Test vòng 2 (regression cho review) | 17 test mới trong `PaymentPhase2Checkout.test.tsx` và 5 test mới trong `MemberPaymentsApiView.test.tsx` (gồm 1 test đối chứng "không chặn nhầm"). **Đã kiểm tra ĐỎ trên source cũ** bằng cách hoàn tác riêng phần source của vòng 2: `PaymentPhase2Checkout.test.tsx` có 19 test fail (17 mới + 2 test cũ đã sửa assertion), `MemberPaymentsApiView.test.tsx` có 4 test fail (test đối chứng vẫn xanh); trên source mới tất cả xanh |
| UI mock, 800×600 và 375×812 | Checkout, kết quả "Hết hạn"; không tràn ngang ở 375px |

### E2E cô lập với BE thật (không phải SePay thật)

Môi trường: container Postgres 17 tạm + container BE từ image `scms-be-dev:606dabc` có sẵn trên máy (không build lại; tôi không xác minh image khớp source ngoài tag), mạng Docker riêng, cổng 18080, tài khoản ngân hàng giả `0123456789`, API key và mật khẩu sinh ngẫu nhiên. Webhook chỉ gửi tới BE tạm này. Đã xóa toàn bộ container/network sau khi xong; demo `scms-demo-*` không bị chạm.

Kiểm tra hợp đồng bằng script (20 mục, kết quả khớp mô tả ở §1; ghi tại `e2e-contract-result.json`): checkout 201 + URL đúng định dạng, đúng 17 trường `PaymentResponse` (không có ngân hàng/tài khoản), phát lại cùng key trả cùng id, khác key khi PENDING → 409, webhook thiếu/sai Apikey → 401, sai số tiền → 409 và vẫn PENDING, webhook đúng → PAID/subscription ACTIVE/hóa đơn, webhook trùng idempotent, hủy → `FAILED`+`cancelledAt`+"Cancelled", hủy lại → 409, tạo lại attempt-2 được, webhook muộn vào giao dịch đã hủy → `RECONCILIATION_REQUIRED` + `canRetryOnline=false`, Member gọi `/expire-pending` → 403.

Kiểm tra UI thật của vòng 1 (FE `VITE_USE_MOCK=false` → BE tạm): tạo QR (QR ảnh thật từ `qr.sepay.vn` hiển thị), bấm 3 lần liên tiếp chỉ tạo 1 giao dịch (kiểm DB), F5 giữ nguyên phiên, hủy qua hộp thoại → "Đã hủy" với lý do đã Việt hóa, "Tạo mã QR mới" tạo giao dịch mới, webhook muộn vào phiên đã hủy → màn hình chuyển sang đối soát (sau khi thêm poll danh sách), webhook đúng → trang tự chuyển sang "Thanh toán thành công" kèm số hóa đơn và gói "Đang hoạt động".

### Chưa kiểm chứng được

- SePay thật: chưa có tài khoản, API key, webhook thật. Chưa quét QR bằng app ngân hàng, chưa thấy nội dung `description` ngân hàng thật; chưa có giao dịch tiền thật.
- Job hết hạn của BE (cron 5 phút, hạn 15 phút) chưa chờ chạy; nhánh "Hết hạn" kiểm bằng test đơn vị và mock, không phải bằng BE.
- **Vòng 2 chưa chạy lại E2E trên BE thật.** Các sửa của vòng 2 chỉ được kiểm bằng test đơn vị/component với backend giả lập (`useFakeBackend`) và bằng build; kịch bản trình duyệt + Spring + PostgreSQL của reviewer (QR #1 hủy → QR #2 → tiền #1 đến muộn → F5 khi `/payments/me` lỗi) tôi chưa dựng lại. Phần giao diện mới (khối "đang kiểm tra lịch sử", khối "QR đã hết hạn") chưa được nhìn bằng mắt.
- Thu tại quầy, Manager/Receptionist với BE thật: code không đổi hành vi, chỉ chạy test đơn vị; không E2E.
- Mobile chỉ xem ở chế độ mock; giao diện sáng chưa xem (chỉ thấy dark).
- Chạy test mặc định (song song nhiều worker) có lúc 4–5 test của Training/Support vượt 5 giây do tải máy (khác nhau mỗi lần; chạy riêng hoặc `--maxWorkers=2` đều đạt). Tôi không chạy baseline trên bản `main` sạch để so sánh; các suite này không chạm code đã sửa.

## 5. Blocker và đề xuất cho BE (không sửa BE)

1. **Không có trường ngân hàng/tài khoản/tên chủ TK/nội dung trong `PaymentResponse`.** FE phải parse `checkoutUrl`. Đề nghị thêm `bankCode`, `accountNumber`, `accountName`, `transferContent`, `qrUrl`; `accountName` đã cấu hình nhưng không trả, Member không đối chiếu được người nhận.
2. **Hủy/hết hạn chỉ nhận biết qua chuỗi tiếng Anh** (`failureReason`) và `cancelledAt` (hết hạn không đặt `cancelledAt`). Đề nghị mã máy đọc được (enum `CANCELLED`/`EXPIRED` hoặc `closeReason`). FE đang khớp chuỗi "Payment expired".
3. **Webhook không kiểm `expiresAt`** và job chạy 5 phút/lần: tiền đến trước khi job chạy thì thành PAID, sau khi job chạy thì thành đối soát (reviewer đã tái hiện cả hai nhánh). BE cần thống nhất mốc hiệu lực (`expiresAt` hay thời điểm đóng thực tế). QR SePay không thu hồi được nên phiên đã hủy/hết hạn vẫn nhận tiền → hoàn tiền thủ công.
4. **P1 phía BE (reviewer đã tái hiện lại):** sau khi giao dịch cũ (đã hủy) chuyển `RECONCILIATION_REQUIRED` do tiền đến muộn, giao dịch mới của cùng gói vẫn `PENDING`, và webhook hợp lệ cho nó vẫn chuyển `PAID` + xuất hóa đơn (`PaymentTransactionService.processSepayWebhook / completeSuccessfulPayment / rejectConflictingPayments`). FE chỉ ngăn được việc *hướng dẫn* chuyển khoản; **không ngăn được** người dùng đã lưu mã QR chuyển tiền lần hai, nên có nguy cơ hai khoản tiền cho một gói phải hoàn thủ công. BE cần chốt chính sách (khóa theo subscription khi xử lý webhook, ghi nhận đủ cả hai khoản, đóng/từ chối PENDING anh em, đưa trường hợp mơ hồ sang đối soát) và test hai thứ tự webhook, gửi đồng thời, phát lại.
5. **202 không rõ nghĩa** với SePay (URL được dựng cục bộ, chỉ thiếu khi chưa cấu hình → 503). FE vẫn xử lý PENDING không URL bằng retry cùng key.
6. ~~Giá thập phân~~ — **Đính chính:** mục này ở bản bàn giao vòng 1 là sai. BE `MembershipPackageRequest` có `@AssertTrue "Price must be a whole-number VND amount"` (đã đối chiếu source `origin/dev`; reviewer POST giá 1,5 nhận HTTP 400). Chưa kiểm kê các giá đã lưu từ trước khi có ràng buộc.
7. ~~Chưa có API cho nhân viên tra gói PENDING~~ — **Đính chính:** mục này ở bản bàn giao vòng 1 là sai. Có `GET /api/v1/subscriptions/members/{memberId}` (`MANAGER`/`RECEPTIONIST`) và FE đã gọi nó ở `paymentsApi.ts`. Lẽ ra tôi phải thấy ngay khi đọc client API; tôi đã không đối chiếu đủ trước khi ghi blocker.
8. Cần cấu hình thật: `SEPAY_BANK_CODE`, `SEPAY_ACCOUNT_NUMBER`, `SEPAY_ACCOUNT_NAME`, `SEPAY_WEBHOOK_API_KEY`, `SEPAY_ALLOW_UNSIGNED_WEBHOOK=false` ở production, đăng ký webhook trong SePay.
9. Ghi chú nhỏ: các thuộc tính `app.bootstrap-manager.*` có trong `application.properties` nhưng tôi không tìm thấy code dùng chúng ở `origin/dev` (khi E2E phải nâng quyền tài khoản trong DB tạm).

## 6. Tích hợp vào `main` mà không ảnh hưởng PR khác

Chưa làm gì trên remote. Gợi ý khi bạn quyết định tích hợp:

1. Dùng worktree/clone riêng, không làm trên checkout đang có PR khác: `git switch -c feat/fe-sepay-vietqr main` rồi áp dụng `git am sepay-fe.patch` (hoặc `git apply --3way`). Patch dựa trên `main` `9377031`.
2. File dễ xung đột (đối chiếu commit của các nhánh hiện có, chỉ đọc):
   - `review/integration-prs` (6 commit) sửa `paymentsApi.ts`, `CounterPaymentPanel*`, `RealPayosCheckout.tsx`, `StaffPaymentsApiView.tsx`, `TransactionsView.tsx`, `usePaymentWrites.ts`, `PaymentResultPage.tsx`, `paymentWritePolicy.ts`, các test payments và `router.tsx`. Nếu nhánh này vào `main` trước, rebase PR SePay lên sau và giải quyết bằng cách giữ bản SePay rồi áp lại thay đổi của họ; riêng `RealPayosCheckout.tsx` đã đổi tên thành `RealSePayCheckout.tsx` (xung đột rename/modify: áp sửa của họ vào file mới).
   - `feat/email-otp-verification`: `router.tsx`, `routes.ts` (ở PR này chỉ sửa chú thích) và `FE_Traceability.md`.
   - `docs/fe-be-acceptance-1215`: `FE_Traceability.md` (PR này chỉ thêm ghi chú đầu §0/§4 và §14 ở cuối).
   - `feat/home-company-map`: `HomeFooter.tsx` (chỉ đổi chữ).
   - Worktree `Front-End-wt-training-body-map` đang có chỉnh sửa chưa commit ở các file payments; nên hỏi người đang làm trước khi tích hợp.
3. Thứ tự đề nghị: PR chạm payments khác vào trước hoặc báo họ rebase; SePay sau cùng vì đổi tên/xóa file.
4. Triển khai: FE này đi cùng BE ≥ `606dabc`. FE mới với BE cũ (PayOS) sẽ chặn QR vì URL không phải `qr.sepay.vn`; FE cũ với BE mới không thanh toán online được.
5. Trước khi bật cho người dùng: đặt cấu hình SePay thật ở BE, thử một giao dịch nhỏ ở môi trường staging của SePay, xác nhận webhook về đúng `/api/v1/payments/sepay/webhook`.
6. Ba file `docs/FE_BE_API_MAPPING.md`, `docs/PAYMENT_BE_INTEGRATION.md`, `docs/SHARED_LAYOUT_BACKLOG.md` đang chưa được git theo dõi ở `Front-End` nên không nằm trong patch. Hai file đầu vẫn mô tả PayOS; cần cập nhật riêng khi chúng được đưa vào git.

## 7. Kết quả xử lý review độc lập (vòng 2)

Nguồn: báo cáo review độc lập (BE `606dabc` chạy thật + PostgreSQL 17 riêng; Vitest cả hai chế độ 415/415; typecheck/lint/build đạt). Verdict: REQUEST CHANGES, không có P0.

### 7.1 Lỗi phía FE — đã sửa

| # | Mức | Lỗi (đã được reviewer tái hiện) | Cách sửa | Regression test (đỏ trên source cũ, xanh trên source mới) |
|---|---|---|---|---|
| 1 | P1 | F5 trang checkout khi `GET /payments/me` lỗi: vẫn hiện QR, 4 nút sao chép và hướng dẫn quét dù gói có giao dịch cần đối soát; danh sách không tự tải lại | `resolveCheckoutView` nhận `historyVerified` và trả `kind: 'unverified'`; `RealSePayCheckout` chỉ coi là đã xác minh khi cả danh sách giao dịch lẫn gói đăng ký đã có dữ liệu. Chưa xác minh → không QR, không sao chép, không tạo mới, hiện trạng thái kiểm tra/lỗi. `useMyRealPayments`/`useMySubscriptions` tự thử lại mỗi 3 giây khi lần đọc đầu lỗi | `F5 /payments/checkout/2 khi /payments/me lỗi…`; `khi mạng phục hồi, lịch sử có khoản cần đối soát…`; `tự thử lại danh sách…`; `danh sách phản hồi chậm…`; `gói đăng ký chưa đọc được…`; `resolveCheckoutView trả "unverified"…` |
| 2 | P1 | Resolver loại bản danh sách cùng ID rồi luôn tin chi tiết; chi tiết PENDING cũ có thể đưa giao dịch đã PAID/RECONCILIATION_REQUIRED/FAILED về màn quét | Cùng ID thì bản có trạng thái "tiến xa hơn" thắng (`STATUS_RANK`); thêm `hasStatusConflict` và effect đọc lại cả hai nguồn khi lệch | `it.each` ba trạng thái (cả hai chiều); `cùng trạng thái ở hai nguồn…`; `trên màn hình: danh sách FAILED mà chi tiết kẹt PENDING…` (kiểm cả việc đọc lại hai nguồn) |
| 3 | P2 | Hết hạn vẫn hiện ảnh QR (mờ) và câu "Mở app ngân hàng … quét mã QR" | Hết hạn thì không render `SePayQrPanel`; chỉ còn khối "Phiên #N đã quá hạn — mã QR đã được ẩn" + cảnh báo không chuyển khoản; tiêu đề/mô tả "Quét mã VietQR" cũng ẩn; vẫn poll và đọc lại BE | `khi chạm expiresAt…` (nay khẳng định không còn `img`, nút "Sao chép", "Mở app ngân hàng", "Quét mã VietQR") |
| 4 | P2 | Trang kết quả PayOS cũ (sau V6) FAILED vẫn mời "Tạo mã QR mới" và ghi "Phiên VietQR này đã đóng" dù cùng gói có giao dịch cần đối soát; cờ `canRetryOnline` của BE chỉ nói về riêng giao dịch đó | Trang kết quả đọc danh sách giao dịch, dùng cùng `resolveCheckoutView`; chỉ mời tạo mới khi đã xác minh và cả gói trống; đối soát → hiện hướng dẫn đối soát; còn PENDING khác → dẫn tới phiên đang chờ; nói đúng "thuộc cổng thanh toán cũ (PayOS (cũ))". Cùng quy tắc áp dụng cho banner và panel chi tiết ở "Thanh toán của tôi" (đối soát ưu tiên hơn PENDING) | 4 test "V6" trong `PaymentPhase2Checkout.test.tsx` (dùng DTO thật sau V6: FAILED cũ với `canRetryOnline=true`, PENDING cũ → RECONCILIATION_REQUIRED, `provider=null`); 4 test "đồng nhất hành động theo cả gói" ở `MemberPaymentsApiView.test.tsx` |
| 5 | P3 | `resolveSePayTransfer` dùng `endsWith(id)`: khi thiếu `transactionReference`, giao dịch #2 chấp nhận nội dung `DH12`; tham số thừa/lặp được truyền tiếp vào URL ảnh | `transactionReference` bắt buộc và khớp tuyệt đối với `des`; `des` phải dạng "<chữ><id>"; chỉ nhận `acc/bank/amount/des/template`; URL ảnh QR dựng lại từ giá trị đã kiểm tra | `[P3] chặn nội dung DH12 cho giao dịch #2…`; `[P3] không truyền tiếp tham số lạ/lặp…`; sửa assertion cũ ở `tách ngân hàng, số tài khoản…` |
| 6 | P3 | Hai blocker trong bản bàn giao vòng 1 không đúng (giá thập phân, API tra gói của nhân viên) | Đính chính ở §5 mục 6 và 7 sau khi đối chiếu source BE | — (tài liệu) |

Ghi chú về cách làm: thay đổi tập trung ở `checkoutState.ts`, `sepayCheckout.ts`, `RealSePayCheckout.tsx`, `PaymentResultPage.tsx`, `MemberPaymentsApiView.tsx`, `usePayments.ts`. Thu tại quầy, hóa đơn PDF, xuất Excel, Membership không bị đổi.

### 7.2 Còn phụ thuộc BE (FE không thể tự khắc phục)

| # | Mức | Vấn đề | Việc cần BE |
|---|---|---|---|
| B1 | P1 | Khi giao dịch cũ đang `RECONCILIATION_REQUIRED`, giao dịch mới cùng gói vẫn nhận webhook và chuyển `PAID` + xuất hóa đơn. FE chỉ giảm rủi ro (ẩn QR, ưu tiên đối soát) nhưng không ngăn được người đã lưu mã QR chuyển tiền lần hai | Chốt chính sách, khóa theo subscription, đóng/từ chối PENDING anh em, ghi nhận đủ hai khoản, test hai thứ tự webhook/đồng thời/phát lại, kiểm số lần kích hoạt và hóa đơn |
| B2 | P2 | Kết quả webhook phụ thuộc thời điểm job hết hạn (trước job → PAID, sau job → đối soát); webhook không kiểm `expiresAt` | Thống nhất mốc hiệu lực (`expiresAt` hay lúc đóng thực tế) |
| B3 | — | `PaymentResponse` không có trường người nhận độc lập (ngân hàng, số TK, tên chủ TK, nội dung) nên FE không đối chiếu được tên chủ tài khoản hay kiểm chéo bank/acc với URL | Thêm các trường vào DTO |
| B4 | — | Hủy/hết hạn chỉ nhận biết qua `cancelledAt` và chuỗi tiếng Anh `failureReason` | Mã máy đọc được (enum hoặc `closeReason`) |
| B5 | — | Nhánh HTTP 202 của checkout SePay chưa tái hiện được ở luồng thường (BE dựng URL ngay hoặc trả lỗi cấu hình) | FE vẫn xử lý bằng retry cùng key; test 202 là giả lập, không phải bằng chứng runtime |

### 7.3 Chưa được kiểm chứng ở vòng 2

E2E trên BE thật chưa chạy lại sau các sửa (xem §4); giao diện hai khối mới chưa xem bằng mắt; SePay thật, quét QR, webhook thật, cron hết hạn tự động, DB demo (kể cả việc script V6 thủ công đã áp dụng hay chưa), và việc ghép chung với các PR khác vẫn chưa xác minh.

### 7.4 Tích hợp (bổ sung theo review)

- Patch là diff Git thuần (`git diff --cached`), áp bằng `git apply --index sepay-fe.patch`, không phải `git format-patch`.
- Ba file chưa theo dõi ở `docs/` (`FE_BE_API_MAPPING.md`, `PAYMENT_BE_INTEGRATION.md`, `SHARED_LAYOUT_BACKLOG.md`) không nằm trong patch; tránh `git add -A` khi tích hợp.
- #32 (traceability): xung đột ở cuối `docs/FE_Traceability.md` vì hai phía cùng thêm §14; giữ lịch sử của #32 và đánh lại số mục SePay (ví dụ §15), kiểm lại liên kết nội bộ. #33 (OTP) và #34 (Homepage) sạch khi so sánh ba chiều theo reviewer; cần kiểm nhanh route và Footer sau khi ghép thật.
- Worktree `training-body-map` có thay đổi chưa commit trùng 8 file payments (kể cả `RealPayosCheckout.tsx`, `payosCheckout.ts` bị xóa/đổi tên ở đây): thống nhất với chủ worktree trước.

## 8. Vòng 3: hủy gói chờ thanh toán, QR gói đã hủy, thông báo AI (BE `b32d263`)

Nguồn: báo cáo audit BE `b32d263` (`be_b32d263_independent_audit_and_compatibility.md`) và source BE đọc trực tiếp bằng `git show b32d263:<path>` (không sửa BE, không chạy BE ở vòng này).

### 8.1 Hợp đồng thực tế của `POST /api/v1/subscriptions/{subscriptionId}/cancel`

Đọc từ `MemberSubscriptionController` và `MemberSubscriptionService.cancelPendingSubscription`:

| Mục | Hợp đồng BE | Cách FE xử lý |
|---|---|---|
| Request | Không có body | `membershipsApi.cancelPendingSubscription` gọi `httpClient.post(url)` không body; `memberId` chỉ dùng cho mock, không đi vào URL |
| Quyền | `hasAnyRole('MEMBER','MANAGER','RECEPTIONIST')`; COACH 403; MEMBER chỉ hủy gói của mình, gói người khác trả 404 | Chỉ dựng nút ở panel của MEMBER (`MemberMembershipsPanel`) và panel quầy của MANAGER/RECEPTIONIST (`StaffCounterSubscriptionsPanel`). Route `/memberships` đã chặn COACH bằng `RoleGuard` (khớp 403 của BE) |
| Trạng thái | Chỉ `PENDING_PAYMENT`, ngoài ra 409 "Only pending-payment subscriptions can be cancelled" | `canCancelPendingSubscription` chỉ bật nút khi `status === PENDING_PAYMENT` |
| 409 khác | "Subscription already has a paid payment"; "A payment for this subscription requires gateway reconciliation" | Việt hóa trong `subscriptionCancel.ts`; hộp thoại tự đóng và màn hình báo lỗi, dữ liệu được đọc lại |
| 200 | `ApiResponse<SubscriptionResponse>`, `status: CANCELLED` | Báo thành công, banner chờ thanh toán biến mất, gói chuyển sang "Gói đã kết thúc / Đã hủy" |
| Tác dụng phụ | Mọi payment PENDING của gói → `FAILED`, `cancelledAt`, `failureReason="Subscription cancelled"` | `useCancelPendingSubscription` invalidate `['subscriptions']`, `['payments']` (danh sách, chi tiết, checkout), `['dashboard']` trong `onSettled` (kể cả khi thất bại để đọc lại trạng thái thật) |
| Webhook trễ sau hủy | Payment → `RECONCILIATION_REQUIRED`, gói vẫn `CANCELLED`, không xuất hóa đơn | Checkout vẫn hiện hướng dẫn đối soát (không "thanh toán lại") và không QR |

Giới hạn FE chủ động chấp nhận: màn Gói tập không tải danh sách giao dịch nên **không biết trước** gói có payment PAID/RECONCILIATION_REQUIRED. Nút hiện với mọi gói `PENDING_PAYMENT`; BE là bên quyết định (409) và FE việt hóa + đọc lại dữ liệu. Không giả lập thành công, không tự đổi trạng thái gói ở FE.

### 8.2 Lỗi/việc phía FE — đã làm

| # | Yêu cầu | Thay đổi | Regression test |
|---|---|---|---|
| 1 | Nút hủy gói chờ ở màn Membership theo quyền/trạng thái | `CancelPendingSubscriptionDialog` gắn vào banner "gói chờ thanh toán" của Member và banner xử lý của lễ tân/quản lý | `MembershipsPage.test.tsx` (7 ca trong "hủy gói chờ thanh toán"); `subscriptionCancel.test.ts` (trạng thái nào mới có nút) |
| 2 | Xác nhận, loading, chống gửi lặp, lỗi tiếng Việt | Hộp thoại cảnh báo "đã chuyển khoản thì đừng hủy"; `useRef` chặn gửi lặp; nút "Đang hủy…" khóa cả "Quay lại"; lỗi mạng giữ hộp thoại để "Thử hủy lại"; 404/409 đóng hộp thoại và báo ở màn hình | `chống gửi lặp…`, `mất mạng…`, `409 gói đã có giao dịch PAID…`, `Quay lại…` |
| 3 | Cập nhật cache subscriptions, payments, dashboard, checkout | `useCancelPendingSubscription` (`onSettled`) | `Member: hộp thoại cảnh báo → xác nhận…` kiểm đúng ba khóa invalidate |
| 4 | QR gói đã hủy không hướng dẫn chuyển tiền | `isSubscriptionCancelledPayment`; checkout ẩn QR, countdown, nút sao chép và "Tạo mã QR mới" khi gói không còn `PENDING_PAYMENT` hoặc giao dịch bị đóng vì gói hủy (kể cả khi BE vẫn để `canRetryOnline=true`); hiện lại hướng dẫn đối soát nếu có webhook trễ; trang kết quả dùng câu riêng và chỉ dẫn về Gói tập | 4 test trong "Gói đã hủy … QR không còn hướng dẫn chuyển tiền" + `nhận diện giao dịch bị đóng vì cả gói bị hủy…` |
| 5 | Việt hóa "AI assistant is disabled" | `AI_ERRORS` trong `aiRules.ts` | `BE b32d263 tắt AI (503 "AI assistant is disabled")…` |
| 6 | Việt hóa lý do "Subscription cancelled" | `localizeFailureReason` | `paymentErrors.test.ts` |
| 7 | Củng cố mục còn lại của review vòng 2 ("SePayQrPanel vẫn hiện QR mờ khi `expired`") | `SePayQrPanel expired` nay ẩn hẳn QR, nút sao chép, thông tin chuyển khoản và lời mời quét (dùng ở chế độ mock; chế độ thật vốn không render panel khi quá hạn) | `quá hạn: ẩn hẳn QR…` |
| 8 | Mock đúng hợp đồng BE | `mockCancelPendingSubscription`: 404 gói người khác, 409 ba trường hợp, đóng payment PENDING thành FAILED "Subscription cancelled" | `mock giữ đúng hợp đồng BE…` |

Endpoint thật: `membershipsApi.test.ts` → `hủy gói chờ thanh toán gọi POST /api/v1/subscriptions/{id}/cancel, không body…`.

**Kiểm chứng ĐỎ trên source cũ:** hoàn tác riêng 8 file source của vòng 3 (`RealSePayCheckout`, `checkoutState`, `PaymentResultPage`, `SePayQrPanel`, `paymentErrors`, `aiRules`, `MemberMembershipsPanel`, `StaffCounterSubscriptionsPanel`) rồi chạy payments + ai + memberships: **14 test fail**, sau khi áp lại tất cả xanh. Các test của API (`cancelPendingSubscription`) và `subscriptionCancel.ts` không có phiên bản cũ để so sánh.

### 8.3 Còn phụ thuộc BE (FE không thể tự khắc phục; không sửa BE)

Theo audit `b32d263`, giữ nguyên các mục B1–B5 ở §7.2 và bổ sung:

| # | Mức | Vấn đề | Ảnh hưởng tới FE |
|---|---|---|---|
| B6 | P1 | `processSepayWebhook`: payment mới của cùng subscription vẫn thành `PAID` dù payment cũ đang `RECONCILIATION_REQUIRED` (trùng B1) | Hủy gói không chặn được người đã lưu mã QR chuyển tiền thêm lần nữa |
| B7 | P1 | Timeout AI không được áp dụng | FE chỉ việt hóa lỗi, không sửa được độ trễ |
| B8 | P1 | BR29: Manager vẫn gọi được `POST /payments/offline` | FE đã ẩn ở UI nhưng API vẫn mở |
| B9 | P1 | Đăng nhập email OTP chưa bắt xác minh | Ngoài phạm vi payment/membership |
| B10 | P2 | Webhook không kiểm `expiresAt` (trùng B2) | Kết quả sau hạn phụ thuộc thời điểm job hết hạn |
| B11 | P2 | `cancelPendingSubscription` thiếu `noRollbackFor`: nhánh payment ONLINE không phải SEPAY (PayOS cũ) trả 409 nhưng rollback giao dịch | Gói có payment PayOS cũ đang PENDING không hủy được; FE chỉ hiện 409 đã việt hóa |
| B12 | P2 | Lọc ngày PT lỗi 42P18 (500); mặc định AI/TZ trong docker-compose | Ngoài phạm vi vòng này |
| B13 | P3 | `AIService.chat` không cập nhật `ai_conversations.updated_at` | Thứ tự lịch sử chat có thể sai |
| B14 | — | Webhook có thêm alias `POST /api/v1/sepay/webhook` | FE không gọi webhook; không ảnh hưởng |

### 8.4 Chưa được kiểm chứng ở vòng 3

- **Chưa chạy E2E với BE thật** (container cô lập đã dọn từ trước; không đụng `scms-demo-be`/`scms-demo-pg`). Hợp đồng chỉ được xác nhận qua source BE và test FE giả lập; chưa tái hiện 409/404/403 thực tế.
- Giao diện đã xem bằng mắt ở chế độ mock: hộp thoại hủy và banner của Member (desktop 800×600 tối; di động 375×812 sáng) và banner của lễ tân (desktop). **Chưa xem** màn checkout thật sau khi hủy (cần BE thật), chế độ tối trên di động, và hộp thoại ở màn lễ tân.
- Nút hủy nằm ở banner của lễ tân/quản lý và của Member; chưa thêm vào thanh "gói chờ" ở `/payments` và hàng trong bảng (không cần để hoàn thành yêu cầu).
- SePay thật, quét QR, webhook thật, job hết hạn, DB demo: vẫn chưa xác minh.
