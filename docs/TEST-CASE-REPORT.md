# TEST CASE REPORT — Sutie Reader (Lubu Corp)

> **Tổng cộng:** **64 Test Cases** (`51 PASS`, `5 FAIL`, `6 BLOCKED`, `2 NOT TESTED`)  
> **Ngày thực thi:** `2026-12-25` · Mọi trạng thái `PASS` đều dựa trên bằng chứng thực thi thực tế (lệnh terminal, HTTP response, Chrome/Edge, Lighthouse `13.9.1`).

---

## A. UI & Responsive Testing (12 cases)

| ID | Module | Mô tả kiểm thử | Điều kiện đầu vào | Các bước thực hiện | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `UI-01` | `/` (Guest) | Preloader & tự mở `AuthDialog` | Chưa đăng nhập | Mở `http://localhost:3000/` trên Chrome | Preloader kết thúc mượt, `AuthDialog` mở, ảnh mascot `naturalWidth > 0` | Preloader tắt mượt; `half_head_2_trimmed.webp` (`150×84`), `cat_two_paws.webp` (`130×27`) load tốt | **PASS** |
| `UI-02` | `/` (Guest) | Light/Dark mode & `GravityStarsBackground` | Chưa đăng nhập | Chuyển đổi theme, kiểm `<canvas>` | Nền sao vẽ bình thường, không lỗi JS | Canvas `1440×900` hoạt động, 0 crash | **PASS** |
| `UI-03` | `AuthDialog` | Vị trí bong bóng thoại mascot | `1440×900` & `375×812` | Quan sát mascot khi chào/báo lỗi | Bong bóng không che ô `Mật khẩu` | Che cạnh phải ô `Mật khẩu` trên desktop và phần lớn ô ở `375×812` (`BUG-013`) | **FAIL** |
| `UI-04` | `/posts/[id]` | Màn hình yêu cầu đăng nhập cho bài công khai | ID `6b0eeed544be1f6f4c671c04` | Mở trang khi chưa đăng nhập, bấm mở dialog | Hiển thị màn hình khóa gọn gàng, 0 request `/api/image/*` | Hiển thị sạch, 0 ảnh broken, 0 lỗi `401`, mở được `AuthDialog` | **PASS** |
| `UI-05` | `/contact` | Header, logo `UTM Cookies`, ThemeToggle, back link | Chưa đăng nhập | Mở `/contact`, đổi theme, inspect DOM nút quay lại | Font tải đúng, đổi theme mượt, không lồng `<button>` trong `<a>` | Đã sửa `BUG-006`; re-verify Chrome chỉ còn `link "Về trang chủ"` | **PASS** |
| `UI-06` | `SiteNav` | Mobile drawer `375×812`, `Escape` & `aria-label` | Viewport `375×812` | Mở menu, kiểm `overflow-hidden`, nhấn `Escape` | Mở/đóng mượt, `Escape` đóng, label tiếng Việt | Đã sửa `BUG-007`; re-verify Chrome pass đầy đủ | **PASS** |
| `UI-07` | `/donate` | Giao diện Step 1 Light/Dark & viền header | Chưa đăng nhập | Mở `/donate`, chuyển Dark mode, kiểm `scrollY === 0` và cuộn 50% | Viền header hài hòa, không vạch trắng chói ở top | Đã sửa `BUG-015`; re-verify Chrome `opacity: 0` / `scaleX: 0` ở top, `opacity: 1` (`0.4706`) khi cuộn 50% | **PASS** |
| `UI-08` | `/unlock` | Layout 6 ô PIN & độ tương phản nút disabled | Dark & Light mode, PIN rỗng | Mở `/unlock` chưa nhập đủ 6 số | Nút disabled vẫn đọc rõ chữ (>= 4.5:1) | Đã sửa `BUG-014`; re-verify Chrome Dark **6.93:1**, Light **6.19:1** | **PASS** |
| `UI-09` | Responsive | Không tràn ngang ở `1440/1280/768/375/320` | `/`, `/posts/[id]`, `/contact`, `/donate` | Emulate 5 viewport, đo `scrollWidth <= innerWidth` | 0 tràn ngang, reflow tốt ở `320px` (WCAG 1.4.10) | Tất cả 4 trang đều `scrollWidth === innerWidth` ở cả 5 kích thước | **PASS** |
| `UI-10` | Responsive | Đo `scrollWidth` tự động `/unlock` & `404` tại `1280/768` | Chrome DevTools | Chạy `evaluate_script` tại `1280×720` và `768×1024` | Đo được `scrollWidth === innerWidth` | Timeout quyền MCP khi gọi `evaluate_script`; đã kiểm tra trực quan ở `1440`, `375`, `320` | **BLOCKED** |
| `UI-11` | A11y Core | Landmarks `<main id="main-content">`, `<h1>`, ARIA | Các trang khách | Re-check DOM & DevTools Issues sau Phase 5 | Skip link có đích, `role="alert"`, `aria-pressed`, `id`/`name`, `autocomplete` | Đã sửa `BUG-008`; DevTools Issues = 0, Lighthouse A11y `100` trên 4/5 trang | **PASS** |
| `UI-12` | `/contact` | Độ tương phản `TypewriterPlaceholder` | Dark mode | Chạy Lighthouse A11y `color-contrast` | Tỷ lệ >= `4.5:1` | `4.17:1` (`#737373` trên `#0a0a0a`) (`BUG-016`) | **FAIL** |

---

## B. Functional Testing (10 cases)

| ID | Module | Mô tả kiểm thử | Điều kiện đầu vào | Các bước thực hiện | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `FN-01` | `AuthDialog` | Submit Login rỗng | Email & Password rỗng | Bấm Đăng nhập | Chặn client-side, báo lỗi `role="alert"`, không gọi API | Mascot bonk + `"Nhập email hoặc tên đăng nhập."` (`role="alert"`), 0 request | **PASS** |
| `FN-02` | `AuthDialog` | Submit Register rỗng | Tất cả input rỗng | Chuyển tab Đăng ký → bấm submit | Báo thiếu Họ và tên (không báo mật khẩu yếu) | Đã sửa `BUG-005`; hiển thị `"Vui lòng nhập họ và tên."` (`role="alert"`) | **PASS** |
| `FN-03` | `AuthDialog` | Nhất quán placeholder tab Đăng ký | Mở tab Đăng ký | So sánh mô tả và placeholder ô Email | Placeholder nhắc Gmail rõ ràng | Mô tả yêu cầu Gmail nhưng placeholder vẫn là `"Email hoặc tên đăng nhập"` (`BUG-017`) | **FAIL** |
| `FN-04` | `/contact` | Submit form liên hệ rỗng | Input rỗng | Bấm gửi | HTML5 validation chặn gửi, không gọi `POST /api/contact` | Trình duyệt chặn `#contact-name`, 0 request | **PASS** |
| `FN-05` | `/donate` | Chọn preset, nhập số tiền tùy ý, xóa số tiền | Step 1 | Bấm `50.000đ` → Xóa → nhập `12500` | Format `50.000` / `12.500`, `aria-pressed=true`, hiện nút xóa | Đạt đúng toàn bộ hành vi, 0 request tạo hóa đơn | **PASS** |
| `FN-06` | `/unlock` | Lọc ký tự không phải số ở ô PIN | Nhập `"12a"` | Gõ vào ô PIN (không nhập đủ 6 số) | Chỉ giữ `"12"`, 2 ô sáng, nút disabled | Hoạt động đúng | **PASS** |
| `FN-07` | Auth / Reader | Đăng nhập, OTP, Profile avatar, đọc DRM Canvas, Bookmark | Cần tài khoản & DB test | Không thực hiện trên production | Luồng đọc, bookmark, scramble chạy mượt | Thiếu tài khoản/DB test an toàn; logic đã phủ unit tests | **BLOCKED** |
| `FN-08` | Contact / Donate | Gửi email thật, tạo hóa đơn `STxxxxxx`, Webhook SePay | Cần SMTP/DB test | Không thực hiện để tránh rác DB/email thật | Tạo hóa đơn, polling, đối soát chính xác | Đã phủ unit tests (`donateInvoice`, `donateWebhook`), E2E thật chờ DB test | **BLOCKED** |
| `FN-09` | `/admin`, `/products` | CRUD truyện/chương/tag/user/donation, ZIP, Drive sync | Cần session admin & DB test | Không thực hiện trên dữ liệu thật | 5 tab CMS hoạt động đầy đủ | Thiếu môi trường staging; đã review code & unit tests | **BLOCKED** |
| `FN-10` | Proxy / 404 | Truy cập đường dẫn lạ khi `UNLOCK_PIN` bật | `/nonexistent-qa-404-check` | Gửi request không có cookie `site_access_token` | HTTP `404` thật (`not-found.tsx`), không redirect `/unlock` | Đã sửa `BUG-022`; HTTP `404` thật trên Chrome & probe (`/admin`, `/products` vẫn `307`) | **PASS** |

---

## C. API & Backend Testing (16 cases)

| ID | Module | Mô tả kiểm thử | Điều kiện đầu vào | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `API-01` | SEO | `GET /robots.txt` | Public | `200`, disallow `/admin`, `/api`, `/unlock`, `/products` | `200`, khớp chính xác | **PASS** |
| `API-02` | SEO | `GET /sitemap.xml` | Public | `200`, XML hợp lệ | `200`, `2345` bytes XML hợp lệ | **PASS** |
| `API-03` | Tags | `GET /api/tags` (cache L1/L2) | Public | `200`, `MISS` rồi `HIT` | `200`, `X-Sutie-Cache: MISS` → `HIT` | **PASS** |
| `API-04` | Posts | `GET /api/posts` (UTF-8 + sau nâng `mongodb@7.9.1`) | Public | `200`, 10 truyện public, UTF-8 chuẩn, không lộ Drive/Worker | `200`, 10 truyện, URL bìa `/api/og-image/<id>`, `HIT` | **PASS** |
| `API-05` | Auth | `GET /api/auth/me` (chưa đăng nhập) | Không cookie | `200` `{ user: null }` | `200` `{"user":null}` | **PASS** |
| `API-06` | Chapters | `GET /api/posts/[id]`, `?lite=1`, `/chapters`, `/chapters/1` | Public post | `200`, không rò rỉ URL ngoài, `Cache-Control: private, no-store` | `200`, `leaks=false`; đã bổ sung `private, no-store` ở `/chapters` (`BUG-011`) | **PASS** |
| `API-07` | Validation | `GET /api/posts/invalid-id`, `000...`, `/chapters/999`, `/abc` | ID/tham số sai | `400` / `404` / `404` / `400` | Trả đúng `400` / `404` / `404` / `400` | **PASS** |
| `API-08` | OG Image | `GET /api/og-image/[public]`, `invalid`, `000...` | Public/sai | `200` WebP / `400` / `404` | `200` (`35114` bytes WebP) / `400` / `404`; đã thêm streaming cap (`BUG-003`) | **PASS** |
| `API-09` | DRM Image | `GET /api/image/bad`, `/api/image/abcdefghijkl` | Không cookie | `400` / `401` | `400` / `401` | **PASS** |
| `API-10` | Donate | `GET /api/donate/invoices/ST000000`, `BADCODE` | Không token | `404` | `404` | **PASS** |
| `API-11` | Donate | `POST /api/donate/invoices` (bad JSON, >4KB, `amount=500`) | Payload lỗi | `400` / `413` / `400` | Trả đúng `400` / `413` / `400` (pre-check `content-length` đã thêm) | **PASS** |
| `API-12` | Telegram | `POST /api/telegram/log` (bad JSON, >8KB ASCII, >8KB UTF-8) | Payload lỗi | `400` / `413` / `413` | Trả đúng `400` / `413` / `413` (đã sửa `BUG-004`) | **PASS** |
| `API-13` | Auth | `POST /api/auth/logout` (không cookie) | Không cookie | `200` an toàn | `200` `{"message":"Đăng xuất thành công"}` | **PASS** |
| `API-14` | SSR 404 | `GET /posts/000000000000000000000000`, `/posts/not-an-objectid` | ID không tồn tại | HTTP `404` | HTTP `200` (Soft 404 kèm `noindex` do streaming `loading.tsx`, `BUG-012`) | **FAIL** |
| `API-15` | Assets | `GET` 17 tệp tĩnh trong `public/` | Public | `200`, MIME & `Cache-Control` đúng | 17/17 trả `200` (`/sw.js` `max-age=0`, fonts `immutable`) | **PASS** |
| `API-16` | CRUD DB | `POST/PUT/DELETE` có xác thực & race/optimistic locking | Cần `MONGODB_TEST_URI` | Status & DB nhất quán | Chưa chạy trên DB test (không được ghi lên DB thật) | **BLOCKED** |

---

## D. Performance Testing — Lighthouse `13.9.1` Prod `:3001` (6 cases)

| ID | Route & Chế độ | P | A11y | BP* | SEO | FCP | LCP | CLS | TBT | SI | Size | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `PERF-01` | `/` (Mobile) | 97 | 100 | 96 | 100 | `1.2 s` | `1.5 s` | `0.026` | `170 ms` | `2.2 s` | `716 KiB` | **PASS** |
| `PERF-02` | `/` (Desktop) | 100 | 100 | 96 | 100 | `0.3 s` | `0.4 s` | `0.006` | `0 ms` | `0.6 s` | `716 KiB` | **PASS** |
| `PERF-03` | `/contact` (Mobile) | 99 | 96 | 96 | 100 | `1.1 s` | `1.1 s` | `0` | `120 ms` | `1.7 s` | `591 KiB` | **PASS** |
| `PERF-04` | `/donate` (Mobile) | 99 | 100 | 96 | 100 | `1.2 s` | `1.2 s` | `0` | `120 ms` | `1.6 s` | `621 KiB` | **PASS** |
| `PERF-05` | `/unlock` (Mobile) | 99 | 100 | 96 | 63† | `1.1 s` | `1.1 s` | `0` | `100 ms` | `1.6 s` | `570 KiB` | **PASS** |
| `PERF-06` | `/posts/[id]` (Mobile) | 98 | 100 | 96 | 91 | `1.1 s` | `1.1 s` | `0` | `160 ms` | `1.1 s` | `567 KiB` | **PASS** |

*(`*` BP 96 chỉ do `/_vercel/speed-insights/script.js` 404 trên localhost; `†` `/unlock` noindex có chủ đích.)*

---

## E. Security Testing (10 cases)

| ID | Hạng mục | Kiểm thử thực tế | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `SEC-01` | Broken Access Control | Gọi 6 endpoint admin/roles/token không cookie | `403` | 6/6 trả `403` | **PASS** |
| `SEC-02` | Broken Auth (Mutations) | Gọi 16 endpoint thay đổi dữ liệu không cookie | `401` / `403` | 16/16 bị chặn đúng mã | **PASS** |
| `SEC-03` | Route Guard (`proxy.ts`) | Truy cập `/admin`, `/admin?tab=donations`, `/products` | Redirect `/` | 3/3 `307` về `/` | **PASS** |
| `SEC-04` | Open Redirect | `/api/auth/refresh?callbackUrl=https://evil.example`, `/unlock?callbackUrl=...` | Chặn host ngoài | Chuyển về `/` an toàn | **PASS** |
| `SEC-05` | Webhook Forgery | `POST /api/donate/webhook` thiếu / sai chữ ký HMAC | `401` | `401 Unauthorized` | **PASS** |
| `SEC-06` | NoSQL Injection | `GET /api/donate/invoices/ST000000?token[$ne]=` | Không bypass | `404` | **PASS** |
| `SEC-07` | Security Headers & CORS | Production `:3001` headers với `Origin: https://evil.example` | CSP không `'unsafe-eval'`, không wildcard CORS, không `X-Powered-By` | Đạt 100% | **PASS** |
| `SEC-08` | Prod Dependency Audit | `npm audit --omit=dev --audit-level=high` | Exit 0 | Đã sửa `BUG-001/002` → Exit 0 | **PASS** |
| `SEC-09` | Full Dependency Audit | `npm audit` (gồm devDeps) | 0 CRITICAL/HIGH | Còn `cross-spawn` (CRITICAL dev-only) & 12 MOD (`BUG-018`) | **FAIL** |
| `SEC-10` | Secret & Log Sanitization | Kiểm tên biến `.env` (không in giá trị) & `sanitizeData()` | Khóa ghép được ẩn; khuyến nghị tách `SITE_UNLOCK_SECRET` | `sanitizeData` đã fix & unit test pass; `SITE_UNLOCK_SECRET` còn trống (`BUG-019`) | **PASS** |

---

## F. Compatibility Testing (4 cases)

| ID | Trình duyệt / Môi trường | Phạm vi kiểm thử | Kết quả | Status |
| :--- | :--- | :--- | :--- | :---: |
| `CMP-01` | Google Chrome (Windows) | Kiểm thử tương tác + Responsive 5 viewport + Lighthouse `13.9.1` | Hoạt động ổn định, không tràn ngang | **PASS** |
| `CMP-02` | Microsoft Edge (Headless) | `--dump-dom` trên `/contact`, `/donate`, `/unlock`, `/posts/[id]` | 4/4 render đầy đủ `<title>`, `<main>`, `<h1>` | **PASS** |
| `CMP-03` | Mozilla Firefox | Không cài đặt trên máy kiểm thử | Chưa thực thi | **NOT TESTED** |
| `CMP-04` | Apple Safari / iOS Safari | Môi trường Windows không có Safari | Chưa thực thi | **NOT TESTED** |

---

## G. Integration & Automated Suite Checks (6 cases)

| ID | Kiểm tra | Lệnh | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `INT-01` | TypeScript | `npx tsc --noEmit` | Exit 0 | Exit 0 | **PASS** |
| `INT-02` | ESLint | `npm run lint` | Exit 0 | Exit 0 | **PASS** |
| `INT-03` | Encoding | `node scripts/check-mojibake.mjs` | Exit 0 | `Mojibake check passed.` | **PASS** |
| `INT-04` | Unit & Security Tests | `npm test` | 100% pass | **289/289 pass** (89 suites) | **PASS** |
| `INT-05` | Production Build | `npm run build` | Exit 0 | Exit 0 (`24.4s` compile, 23/23 static) | **PASS** |
| `INT-06` | DB/Redis Integration Tests | `npm run test:integration` | 9/9 files pass | Thiếu `MONGODB_TEST_URI`, local Mongo `27017` / Redis `6379` tắt | **BLOCKED** |
