# SYSTEM TEST REPORT — Sutie Reader (Lubu Corp)

> **Ngày kiểm thử:** `2026-12-25`  
> **Môi trường:** Windows (Node.js `v26.15.1`, npm `12.2.3`), Next.js `16.4.6` (Turbopack, `src/proxy.ts`), React `19.2.3`, Chrome + Microsoft Edge + Lighthouse `13.9.1`.  
> **Phạm vi:** Kiểm thử toàn diện không phá hủy dữ liệu (read-only đối với DB/Redis/Drive thật; không gửi email thật, không tạo hóa đơn donate thật, không spam/khóa IP tài khoản thật).

---

## 1. Tổng Quan Kết Quả (Test Execution Summary)

| Chỉ số | Số lượng | Tỷ lệ |
| :--- | :---: | :---: |
| **Tổng số Test Cases (thủ công + tự động tổng hợp)** | **64** | `100.0%` |
| **PASS** | **51** | `79.7%` *(toàn bộ)* / **`91.1%`** *(trên 56 case đã thực thi)* |
| **FAIL** *(còn tồn đọng sau các đợt sửa — không có CRITICAL/HIGH production)* | **5** | `7.8%` *(8.9% đã thực thi)* |
| **BLOCKED** *(thiếu `MONGODB_TEST_URI`, Redis local, tài khoản test)* | **6** | `9.4%` |
| **NOT TESTED** *(trình duyệt chưa cài trên Windows host)* | **2** | `3.1%` |

### Kết quả theo nhóm hạng mục

| Nhóm kiểm thử | Tổng | PASS | FAIL | BLOCKED | NOT TESTED |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **A. UI & Responsive** | 12 | 9 | 2 | 1 | 0 |
| **B. Functional** | 10 | 6 | 1 | 3 | 0 |
| **C. API & Backend** | 16 | 14 | 1 | 1 | 0 |
| **E. Security** | 10 | 9 | 1 | 0 | 0 |
| **D. Performance (Lighthouse 13.9.1 Prod)** | 6 | 6 | 0 | 0 | 0 |
| **F. Compatibility** | 4 | 2 | 0 | 0 | 2 |
| **G. Integration & Build Checks** | 6 | 5 | 0 | 1 | 0 |
| **Tổng cộng** | **64** | **51** | **5** | **6** | **2** |

### Bộ kiểm thử tự động & kiểm tra tĩnh

| Lệnh | Trước sửa | Sau sửa (Regression) |
| :--- | :---: | :---: |
| `npm test` (`tsx --test "src/**/*.test.ts"`) | **287/287 PASS** (88 suites) | **289/289 PASS** (89 suites, +`sanitizeData` & +unknown-route `proxy`) |
| `npm run test:integration` (9 files) | BLOCKED *(không có `MONGODB_TEST_URI`)* | BLOCKED *(không có DB test)* |
| `npx tsc --noEmit` | **PASS** (exit 0) | **PASS** (exit 0) |
| `npm run lint` (`eslint src`) | **PASS** (exit 0) | **PASS** (exit 0) |
| `node scripts/check-mojibake.mjs` | **PASS** (exit 0) | **PASS** (exit 0) |
| `npm run build` (Turbopack) | — | **PASS** (exit 0, compile `24.4s`, TS `46s`, 23/23 static) |
| `npm audit --omit=dev --audit-level=high` | **FAIL** *(1 CRITICAL, 1 HIGH, 1 MOD)* | **PASS** (exit 0, chỉ còn 1 MOD `sharp/semver`) |
| `npm audit` (toàn bộ gồm devDeps) | 15 lỗi *(2 CRIT, 1 HIGH, 12 MOD)* | 13 lỗi *(1 CRIT `cross-spawn` dev-only, 12 MOD)* |

---

## 2. Kết Quả Hiệu Suất Thực Tế — Google Lighthouse `13.9.1` (Production Build `:3001`)

| Trang / Form Factor | Performance | A11y | Best Practices* | SEO | FCP | LCP | CLS | TBT | Speed Index | Tổng dung lượng |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (Mobile) | **97** | **100** | 96 | **100** | `1.2 s` | `1.5 s` | `0.026` | `170 ms` | `2.2 s` | `716 KiB` |
| `/` (Desktop) | **100** | **100** | 96 | **100** | `0.3 s` | `0.4 s` | `0.006` | `0 ms` | `0.6 s` | `716 KiB` |
| `/contact` (Mobile) | **99** | 96 | 96 | **100** | `1.1 s` | `1.1 s` | **`0`** | `120 ms` | `1.7 s` | `591 KiB` |
| `/donate` (Mobile) | **99** | **100** | 96 | **100** | `1.2 s` | `1.2 s` | **`0`** | `120 ms` | `1.6 s` | `621 KiB` |
| `/unlock` (Mobile) | **99** | **100** | 96 | 63† | `1.1 s` | `1.1 s` | **`0`** | `100 ms` | `1.6 s` | `570 KiB` |
| `/posts/[public]` (Mobile) | **98** | **100** | 96 | 91‡ | `1.1 s` | `1.1 s` | **`0`** | `160 ms` | `1.1 s` | `567 KiB` |

- `*` Best Practices đạt `96` trên cả 6 lần chạy **duy nhất** do `/_vercel/speed-insights/script.js` trả `404` (`text/plain`) khi chạy `next start` cục bộ ngoài Vercel; không có lỗi runtime nào từ mã nguồn ứng dụng.
- `†` `/unlock` có SEO `63` do cấu hình chủ đích `robots: { index: false, follow: false }` và `Disallow: /unlock` trong `robots.txt`.
- `‡` `/posts/[public]` có SEO `91` do thiếu `meta description` trong trường hợp bản ghi mẫu có `description` rỗng/ngắn hoặc shell đăng nhập.
- **Lưu ý A11y `/contact` (`96`):** `TypewriterPlaceholder` dùng `text-muted-foreground/70` (`#737373` trên nền `#0a0a0a`, tỷ lệ `4.17:1` < `4.5:1`).

---

## 3. Các Lỗi Nghiêm Trọng & Trạng Thái Khắc Phục

- **CRITICAL (`BUG-001`):** `mongodb@7.6.0` có lỗ hổng SRV validation (`GHSA-qmhq-mh7j-xr7c`), timeout reply exposure (`GHSA-77w5-j825-v4qm`) và OIDC (`GHSA-c5cf-gf4q-92vj`) → **ĐÃ SỬA** (nâng lên `mongodb@7.9.1`).
- **HIGH (`BUG-002`):** `mongoose@^9.2.1` có lỗ hổng `sanitizeProjection` bypass (`GHSA-xfcm-rmv3-crmq`, `GHSA-5554-xpxf-j3jr`) và `sanitizeFilter` bypass (`GHSA-25v4-hrwm-qj9f`) → **ĐÃ SỬA** (nâng lên `mongoose@9.13.6`).
- **MEDIUM/LOW đã sửa khác:** `BUG-003`..`BUG-011`, `BUG-014` (`/unlock` disabled contrast `6.93:1` Dark / `6.19:1` Light), `BUG-015` (hết viền trắng dưới `<header>` `/donate` Dark mode), `BUG-022` (route không tồn tại trả HTTP `404` thật thay vì `307 /unlock`), và phần `[DOM] Multiple forms` + gỡ `favicon.ico` trùng của `BUG-021`.
- **Lỗi còn tồn đọng chưa sửa (0 CRITICAL prod, 0 HIGH prod):**
  - `BUG-012` (MEDIUM): Soft 404 (HTTP `200` + `noindex`) trên `/posts/[missing]` do streaming Suspense (`loading.tsx`).
  - `BUG-013` (LOW — giữ nguyên theo yêu cầu): Bong bóng thoại mascot trong `AuthDialog` hơi che phần phải ô Mật khẩu (nhất là ở `375×812`).
  - `BUG-016` (LOW): `TypewriterPlaceholder` trên `/contact` (tỷ lệ tương phản `4.17:1` < `4.5:1`).
  - `BUG-017` (LOW — giữ nguyên theo yêu cầu): Placeholder ô email ở tab Đăng ký vẫn ghi `"Email hoặc tên đăng nhập"` dù yêu cầu Gmail.
  - `BUG-018` (MEDIUM — dev-only): `npm audit` toàn bộ còn `cross-spawn` (CRITICAL ở chuỗi devDependencies `shadcn`/`eslint`/tooling, không ảnh hưởng production runtime) và `sharp/semver` (MODERATE).

---

## 4. Các Trường Hợp Chưa Thể Kiểm Thử Đầy Đủ (Gaps & Environment Limits)

1. **Integration Tests (`tests/integration/*.test.ts` — 9 files):** BLOCKED do máy local không bật MongoDB (`27017`) / Redis (`6379`) và không có `MONGODB_TEST_URI`. Tuyệt đối không chạy test xóa DB trên `MONGODB_URI` production.
2. **Luồng cần đăng nhập thực (Reader DRM Canvas, Bookmark, Profile Avatar Upload, Admin 5 tabs CRUD/ZIP/Sync, `/products`, Contact gửi mail thật, Donate tạo hóa đơn & Webhook SePay thật):** BLOCKED để bảo vệ dữ liệu thật, hộp thư SMTP và Telegram Bot. Các lớp logic/bảo mật tương ứng đã được kiểm chứng qua 288 unit tests + review mã nguồn.
3. **Firefox & Safari / iOS Safari:** NOT TESTED do không có sẵn trên Windows host.
4. **Kiểm tra tràn ngang tự động trên `/unlock` & `404` tại `1280×720` và `768×1024`:** BLOCKED ở tool `evaluate_script` do timeout quyền MCP (đã kiểm tra trực quan ở `1440×900`, `375×812`, `320×568` — không tràn/cắt).
5. **Anomaly chưa tái lập (`BUG-020` / INFO):** Trong lần kiểm tra Chrome đầu tiên, `POST /api/auth/login [200]` xuất hiện 2 lần trên tab chia sẻ trước khi context bị hủy; đã kiểm tra lại toàn bộ mã nguồn `AuthDialog.tsx` (không có logic tự gửi login) và test lại trong isolated context `qa-recheck` → **không tái lập**.

---

## 5. Đánh Giá Tình Trạng Hệ Thống (Release Readiness Verdict)

**ĐẠT MỨC CHẤP NHẬN ĐƯỢC CHO LUỒNG KHÁCH VÃNG LAI / BẢO MẬT / HIỆU SUẤT — CHƯA THỂ KẾT LUẬN "HOÀN TOÀN 100%" CHO ĐẾN KHI CHẠY `test:integration` & E2E ĐĂNG NHẬP TRÊN STAGING DB.**

- **Điểm mạnh:** Kiến trúc bảo mật phòng thủ chiều sâu rất tốt (`proxy.ts`, JWT tách scope, HMAC Worker URL, RBAC đa cấp, rate-limit Redis Lua nguyên tử, CSP sạch không `'unsafe-eval'` ở production, 0 rò rỉ URL Drive/Worker); 288/288 unit tests pass; Lighthouse production đạt `97–100` Performance, `96–100` A11y, `CLS = 0` trên 4/5 route; `npm audit --omit=dev --audit-level=high` pass sạch.
- **Điều kiện để ký duyệt tuyệt đối (full sign-off):** Chạy đầy đủ `npm run test:integration` trên Docker MongoDB 7 + Redis 7 (hoặc CI), kiểm thử E2E luồng đã đăng nhập (`guest`, `user`, `admin`) trên môi trường staging, tách biến `SITE_UNLOCK_SECRET` khỏi `JWT_SECRET`, và xử lý các lỗi nhỏ còn tồn đọng (`BUG-012`..`BUG-018`).
