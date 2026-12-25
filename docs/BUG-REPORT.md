# BUG REPORT — Sutie Reader (Lubu Corp)

> **Ngày báo cáo:** `2026-12-25`  
> **Quy ước mức độ nghiêm trọng:** `CRITICAL` | `HIGH` | `MEDIUM` | `LOW` | `INFO`

---

## Bảng Tổng Hợp Lỗi

| Bug ID | Mức độ | Module | Trạng thái | Tóm tắt |
| :--- | :---: | :--- | :---: | :--- |
| `BUG-001` | **CRITICAL** | Dependencies (`mongodb`) | **FIXED** | `mongodb@7.6.0` dính 3 lỗ hổng (SRV validation, timeout leak, OIDC) |
| `BUG-002` | **HIGH** | Dependencies (`mongoose`) | **FIXED** | `mongoose@9.2.1` dính 3 lỗ hổng (`sanitizeProjection`/`sanitizeFilter`) |
| `BUG-003` | **MEDIUM** | API (`/api/og-image/[postId]`) | **FIXED** | Buffering toàn bộ ảnh upstream vào RAM trước khi kiểm giới hạn 25MB |
| `BUG-004` | **MEDIUM** | API (`/api/telegram/log`, `/api/donate/invoices`) | **FIXED** | Kiểm giới hạn bằng UTF-16 `.length` thay vì byte UTF-8 và thiếu pre-check `content-length` |
| `BUG-005` | **MEDIUM** | UI / Validation (`AuthDialog`) | **FIXED** | Submit form Đăng ký rỗng báo `"Mật khẩu quá yếu..."` thay vì yêu cầu điền Họ tên/Email |
| `BUG-006` | **MEDIUM** | A11y / HTML (`/contact`) | **FIXED** | Lồng `<button>` bên trong `<a>` (`<Link passHref><Button>`) |
| `BUG-007` | **MEDIUM** | UX / A11y (`SiteNav`) | **FIXED** | Mobile drawer không đóng được bằng phím `Escape` |
| `BUG-008` | **LOW** | A11y (Skip-link / Landmarks / Alerts) | **FIXED** | Thiếu `<main id="main-content">`, `<h1>` guest `/`, `role="alert"`, `aria-pressed`, `id`/`name`, `autocomplete`, contrast lỗi `text-red-500` |
| `BUG-009` | **LOW** | UI / CLS (`ThemeToggle`, `ScrollProgress`) | **FIXED** | `ThemeToggle` trả `null` trước mount (gây CLS); `ScrollProgress` có thể hiện vạch full trên trang không cuộn |
| `BUG-010` | **LOW** | A11y (`PostsTab`, `UsersTab`, `SitePreloader`) | **FIXED** | Tag chip desktop `20px < 24px`; nút tự xóa admin còn active; `unmountTimer` không hủy khi unmount |
| `BUG-011` | **LOW** | Backend (`telegram/progress`, `admin/donations`, `chapters`, `telegramLogger`) | **FIXED** | Trả `200` + lộ raw error khi lỗi; thiếu `user` log xóa donate; thiếu `Cache-Control: private, no-store`; `sanitizeData` bỏ sót khóa ghép |
| `BUG-012` | **MEDIUM** | SEO / Routing (`/posts/[id]`) | **OPEN** | Soft 404: URL `/posts/[missing]` và `/posts/invalid` trả HTTP `200` kèm `noindex` |
| `BUG-013` | **LOW** | UI (`AuthDialog` mobile/desktop) | **OPEN** | Bong bóng thoại mascot hơi đè phần phải ô `Mật khẩu` (rõ nhất ở `375×812`) |
| `BUG-014` | **LOW** | A11y / UI (`/unlock`) | **FIXED** | Độ tương phản nút `"Mở khóa"` `disabled` đạt **6.93:1** (Dark) / **6.19:1** (Light) |
| `BUG-015` | **LOW** | UI (`/donate` Dark mode) | **FIXED** | Hết đường trắng sáng dưới `<header>` ở `scrollY === 0` (`opacity: 0`, `scaleX: 0`) |
| `BUG-016` | **LOW** | A11y (`/contact`) | **OPEN** | `TypewriterPlaceholder` `text-muted-foreground/70` chỉ đạt `4.17:1` (< `4.5:1`) |
| `BUG-017` | **LOW** | UX (`AuthDialog` Register) | **OPEN** | Placeholder ô email ở tab Đăng ký vẫn ghi `"Email hoặc tên đăng nhập"` thay vì chỉ Gmail |
| `BUG-018` | **MEDIUM** | Dev Dependencies (`npm audit`) | **OPEN** | `cross-spawn` (CRITICAL dev-only) và `sharp/semver` (MODERATE) còn trong `npm audit` |
| `BUG-019` | **INFO** | Security Config (`.env` & Docs) | **OPEN** | `SITE_UNLOCK_SECRET` đang để trống (fallback `JWT_SECRET`); `docs/` lệch phiên bản deps và số test; còn 5 component & 3–4 deps không dùng |
| `BUG-020` | **INFO** | Auth / Browser Observation | **NOT REPRODUCED** | Hai request `POST /api/auth/login [200]` xuất hiện ở tab chia sẻ cũ; không tái lập trong isolated context `qa-recheck` và không có auto-submit trong mã nguồn |
| `BUG-021` | **INFO** | UX / Perf (`/`, `/posts/[id]`) | **PARTIAL** | Đã hết `[DOM] Multiple forms` & gỡ `favicon.ico` trùng (`7–12` → `5` cache requests `0 B` trên dev `/`); còn preload font dev & OG title public |
| `BUG-022` | **INFO** | Routing (`src/proxy.ts`) | **FIXED** | Route không tồn tại trước đây trả `307 /unlock?callbackUrl=...` khi bật `UNLOCK_PIN`; nay chỉ chặn `/admin` & `/products` để trả HTTP `404` thật |

---

## Chi Tiết Các Lỗi Đã Khắc Phục & Đang Mở

### `BUG-001` — Lỗ hổng CRITICAL trong `mongodb@7.6.0` *(FIXED)*
- **Module:** `package.json`, `package-lock.json`
- **Tái hiện:** Chạy `npm audit --omit=dev --audit-level=high`.
- **Thực tế:** Báo `mongodb` (`3.3.3 - 7.9.0-dev...`) dính `GHSA-qmhq-mh7j-xr7c` (CRITICAL), `GHSA-77w5-j825-v4qm` (HIGH), `GHSA-c5cf-gf4q-92vj` (MODERATE).
- **Mong đợi:** Không có lỗ hổng CRITICAL/HIGH ở production dependencies.
- **Nguyên nhân:** `package.json` ghim cứng `"mongodb": "7.6.0"`.
- **Khắc phục:** Nâng `mongodb` lên `7.9.1` (khớp `"mongodb": "~7.9"` của `mongoose@9.13.6`).

### `BUG-002` — Lỗ hổng HIGH trong `mongoose@9.2.1` *(FIXED)*
- **Module:** `package.json`, `package-lock.json`
- **Tái hiện:** Chạy `npm audit --omit=dev --audit-level=high`.
- **Thực tế:** Báo `mongoose` (`8.5.0 - 9.12.3`) dính `GHSA-xfcm-rmv3-crmq` (HIGH), `GHSA-25v4-hrwm-qj9f` (MODERATE), `GHSA-5554-xpxf-j3jr` (MODERATE).
- **Mong đợi:** Production dependencies sạch lỗ hổng HIGH/CRITICAL.
- **Khắc phục:** Nâng `mongoose` lên `9.13.6`. Kiểm chứng live `GET /api/posts`, `GET /api/tags`, `npm test`, `npm run build` đều PASS.

### `BUG-003` — Unbounded RAM buffering tại `GET /api/og-image/[postId]` *(FIXED)*
- **Module:** `src/app/api/og-image/[postId]/route.ts`
- **Tái hiện:** Review code dòng `109–112` (đối chiếu với `/api/image/[id]`).
- **Thực tế:** Gọi `Buffer.from(await upstream.arrayBuffer())` trước khi kiểm tra `> 25MB`.
- **Mong đợi:** Đọc stream có giới hạn byte để hủy ngay khi vượt trần `25MB`.
- **Khắc phục:** Thêm `readResponseBufferWithLimit(upstream, MAX_OG_UPSTREAM_BYTES)`.

### `BUG-004` — Thiếu pre-check `content-length` và kiểm UTF-16 `.length` *(FIXED)*
- **Module:** `src/app/api/telegram/log/route.ts`, `src/app/api/donate/invoices/route.ts`
- **Tái hiện:** Gửi `POST /api/telegram/log` với `message: "ế".repeat(3000)` (~9KB UTF-8 nhưng ~3KB UTF-16 code units).
- **Thực tế:** `rawBody.length > 8192` bị vượt qua với chuỗi ký tự đa byte.
- **Mong đợi:** Từ chối HTTP `413` khi kích thước UTF-8 hoặc `content-length` vượt giới hạn.
- **Khắc phục:** Pre-check `content-length` trên cả 2 route và dùng `Buffer.byteLength(rawBody, 'utf8')` ở `/api/telegram/log`. Đã kiểm chứng trả `413` trên bản build production.

### `BUG-005` — Sai thứ tự validation form Đăng ký rỗng *(FIXED)*
- **Module:** `src/components/AuthDialog.tsx`
- **Tái hiện:** Vào `/` → mở tab Đăng ký → bấm submit khi để trống toàn bộ ô.
- **Thực tế:** Hiện thông báo `"Mật khẩu quá yếu. Vui lòng bao gồm chữ hoa, chữ thường và số."` (do kiểm `getPasswordStrength("") < 2` trước).
- **Mong đợi:** Báo thiếu Họ và tên / Email / Mật khẩu theo thứ tự.
- **Khắc phục:** Bổ sung kiểm `!name.trim()`, `!email.trim()`, `!password` trước bước kiểm khớp & độ mạnh mật khẩu. Đã re-verify trên Chrome: hiển thị `"Vui lòng nhập họ và tên."` (`role="alert"`).

### `BUG-006` — Lồng `<button>` bên trong `<a>` tại `/contact` *(FIXED)*
- **Module:** `src/app/contact/page.tsx`
- **Tái hiện:** Inspect DOM nút `"Về trang chủ"` trên `/contact`.
- **Thực tế:** `<Link href="/" passHref><Button>...</Button></Link>` sinh `<button>` nằm trong `<a>` (HTML không hợp lệ / lỗi A11y).
- **Mong đợi:** Dùng `<Link className={cn(buttonVariants(...))}>` tương tự `/donate`.
- **Khắc phục:** Chuyển sang `<Link>` + `buttonVariants`, đồng thời bổ sung `autoComplete="name"` & `autoComplete="email"`.

### `BUG-007` — Mobile drawer không đóng khi nhấn `Escape` *(FIXED)*
- **Module:** `src/components/SiteNav.tsx`
- **Tái hiện:** Viewport `375×812` → mở menu di động → nhấn `Escape`.
- **Thực tế:** Menu không đóng.
- **Mong đợi:** Đóng menu bằng `Escape` theo chuẩn WCAG 2.2 keyboard navigation.
- **Khắc phục:** Thêm `keydown` listener cho `Escape` khi `isMobileMenuOpen === true`. Đã re-verify trên Chrome.

### `BUG-008` — Thiếu landmark `<main id="main-content">`, `<h1>`, ARIA và contrast lỗi *(FIXED)*
- **Module:** `HomeClient.tsx`, `PostDetailClient.tsx`, `DonateClient.tsx`, `unlock/page.tsx`, `not-found.tsx`, `error.tsx`, `AuthDialog.tsx`, `contact/layout.tsx`, `unlock/layout.tsx`
- **Tái hiện:** Audit DOM & Chrome DevTools Issues trên các trang khách.
- **Thực tế:** Skip link `#main-content` không có đích trên nhiều màn hình; `/unlock` thiếu `id`/`name`; `/donate` thiếu `aria-pressed`; lỗi `AuthDialog` thiếu `role="alert"` và dùng `text-red-500` (~3.76:1 trên nền trắng).
- **Mong đợi:** Đầy đủ landmarks, ARIA, contrast >= 4.5:1 và DevTools Issues = 0.
- **Khắc phục:** Đã bổ sung toàn bộ; Lighthouse A11y đạt `100` trên `/`, `/donate`, `/unlock`, `/posts/[id]`.

### `BUG-009` — Hydration pop-in `ThemeToggle` & flash thanh tiến độ `ScrollProgress` *(FIXED)*
- **Module:** `src/components/ThemeToggle.tsx`, `src/components/animate-ui/primitives/animate/scroll-progress.tsx`
- **Tái hiện:** Tải mới `/unlock` hoặc trang ngắn không cuộn.
- **Thực tế:** `ThemeToggle` trả `null` trước mount gây dịch chuyển header; `ScrollProgress` chờ `150ms` mới reset `progress.set(0)` khi `maxScroll <= 0`.
- **Mong đợi:** Header ổn định (`CLS = 0`) và không chớp thanh tiến độ trên trang ngắn.
- **Khắc phục:** Giữ placeholder `h-8 w-8` trước mount ở `ThemeToggle` và gọi `updateProgressOnResize()` + `scale.jump(0)` ngay khi `maxScroll <= 0`. Lighthouse đo `CLS = 0` trên `/contact`, `/donate`, `/unlock`, `/posts/[id]`.

### `BUG-010` — Target size tag chip `PostsTab`, nút tự xóa `UsersTab`, timer `SitePreloader` *(FIXED)*
- **Module:** `src/app/admin/tabs/PostsTab.tsx`, `src/app/admin/tabs/UsersTab.tsx`, `src/components/SitePreloader.tsx`
- **Khắc phục:** Nâng `min-h-5` (`20px`) → `min-h-6` (`24px`); `disabled={isCurrentUser}` cho nút xóa tài khoản chính mình ở `UsersTab`; lưu `unmountTimerRef` và `clearTimeout` khi unmount ở `SitePreloader`.

### `BUG-011` — Cải thiện bảo mật & nhất quán API Backend *(FIXED)*
- **Module:** `telegram/progress/route.ts`, `admin/donations/route.ts`, `posts/[id]/chapters/route.ts`, `lib/telegramLogger.ts`, `posts/route.ts`, `posts/[id]/route.ts`
- **Khắc phục:**
  - `/api/telegram/progress`: trả `400` khi JSON lỗi và `500` với thông báo an toàn thay vì `200` + lộ raw `errorMsg`.
  - `DELETE /api/admin/donations`: truyền `user: await getAuthUser(request)` vào `logApiAction`.
  - `GET /api/posts/[id]/chapters`: thêm `Cache-Control: private, no-store`.
  - `sanitizeData()` (`telegramLogger.ts`): đổi exact-match `Set` sang regex phát hiện khóa ghép (`refreshToken`, `accessToken`, `clientSecret`, `apiKey`, `site_access_token`...) kèm unit test mới.
  - Chuẩn hóa fallback `'Chuong '` → `'Chương '`.

---

### `BUG-012` — Soft 404 (HTTP `200`) trên `/posts/[missing]` và `/posts/invalid` *(OPEN — MEDIUM)*
- **Module:** `src/app/posts/[id]/page.tsx`, `src/app/loading.tsx`
- **Tái hiện:** `GET http://localhost:3000/posts/000000000000000000000000` hoặc `/posts/not-an-objectid`.
- **Thực tế:** Hiển thị giao diện 404 và `<meta name="robots" content="noindex">` nhưng mã trạng thái HTTP là **`200`**.
- **Mong đợi:** Trả HTTP `404` thực sự cho công cụ giám sát / crawler.
- **Nguyên nhân:** Theo tài liệu Next.js 16 (`loading.md`), `<Suspense>` từ `src/app/loading.tsx` bắt đầu stream `200 OK` trước khi Server Component hoàn tất `getPostSummary` và gọi `notFound()`.
- **Phương án khắc phục:** Với ID không phải ObjectId (`!ObjectId.isValid(id)`), có thể từ chối sớm `404` tại `src/proxy.ts` hoặc kiểm tra/rewrite sang route 404 trước khi stream bắt đầu; hoặc chấp nhận hành vi `noindex` chuẩn streaming của Next.js 16.

### `BUG-013` — Bong bóng thoại mascot `AuthDialog` che một phần ô `Mật khẩu` *(OPEN — LOW)*
- **Module:** `src/components/AuthDialog.tsx`
- **Tái hiện:** Mở `/` ở `1440×900` hoặc `375×812` khi mascot đang nói (chào/gợi ý/lỗi).
- **Thực tế:** Bong bóng che cạnh phải ô `Mật khẩu` trên desktop và phần lớn ô trên `375×812`.
- **Phương án khắc phục:** Căn lại `anchor` / vị trí `bottom` hoặc dịch bong bóng sang góc không che input đang hoạt động trên màn hình nhỏ (`< 640px`).

### `BUG-014` — Tương phản nút `disabled` trên `/unlock` (Dark mode) *(FIXED)*
- **Module:** `src/app/unlock/page.tsx`
- **Tái hiện:** Vào `/unlock` ở Dark mode khi chưa đủ 6 số PIN.
- **Thực tế trước sửa:** Nút `"Mở khóa"` dùng `bg-primary` + `disabled:opacity-50` tạo chữ tối trên nền xám trung bình.
- **Khắc phục:** Dùng `border border-transparent ... disabled:opacity-100 disabled:bg-muted disabled:text-foreground/65 disabled:border-border disabled:shadow-none`.
- **Kiểm chứng Chrome:** Dark mode **6.93:1** (`rgb(175,175,175)` / `rgb(38,38,38)`), Light mode **6.19:1** (`rgb(91,91,91)` / `rgb(245,245,245)`).

### `BUG-015` — Đường viền trắng 1px sáng dưới `<header>` trên `/donate` (Dark mode) *(FIXED)*
- **Module:** `src/components/SiteNav.tsx`, `src/components/animate-ui/primitives/animate/scroll-progress.tsx`
- **Tái hiện:** Mở `/donate` ở Dark mode khi trang ở đầu (`scrollY === 0`) hoặc không cuộn được.
- **Thực tế trước sửa:** Thanh `ScrollProgress` (`bg-primary`, gần trắng ở Dark mode) vẫn hiện vạch sáng 1px dưới `<header>`.
- **Khắc phục:** Thêm `visibility` `MotionValue` (`opacity: 0`), `ResizeObserver`, cached `maxScrollRef`, `scroll` listener, và khóa `scale.jump(0)` + `opacity: 0` khi `maxScroll <= 1 || scrollTop <= 1`; thêm `pointer-events-none` ở `SiteNav`.
- **Kiểm chứng Chrome:** Ở `/donate` Dark mode `1440×900` (`scrollY === 0`), đường trắng biến mất hoàn toàn (`opacity: 0`, `scaleX: 0`). Ở `1280×520`, cuộn 50% hiện `opacity: 1` (`scaleX: 0.4706`), về đầu ẩn lại (`opacity: 0`).

### `BUG-016` — Độ tương phản `TypewriterPlaceholder` trên `/contact` *(OPEN — LOW)*
- **Module:** `src/components/TypewriterPlaceholder.tsx`
- **Tái hiện:** Chạy Lighthouse Mobile trên `/contact` (`color-contrast`).
- **Thực tế:** `<span class="truncate text-muted-foreground/70 font-normal">` có màu `#737373` trên nền `#0a0a0a` → tỷ lệ `4.17:1` (< `4.5:1`).
- **Phương án khắc phục:** Đổi `text-muted-foreground/70` → `text-muted-foreground` (tăng tương phản vượt `4.5:1`).

### `BUG-017` — Placeholder ô email ở tab Đăng ký gây nhầm lẫn *(OPEN — LOW)*
- **Module:** `src/components/AuthDialog.tsx`
- **Tái hiện:** Vào `/` → chuyển sang tab `Đăng ký`.
- **Thực tế:** Mô tả yêu cầu `"Dùng địa chỉ Gmail để nhận mã xác thực."` nhưng ô nhập vẫn ghi `"Email hoặc tên đăng nhập"`.
- **Phương án khắc phục:** Đổi placeholder theo `mode`: `mode === 'register' ? 'Địa chỉ Gmail (@gmail.com)' : 'Email hoặc tên đăng nhập'`.

### `BUG-018` — Lỗ hổng còn lại trong `devDependencies` và `sharp/semver` *(OPEN — MEDIUM, dev-only)*
- **Module:** `package-lock.json`
- **Tái hiện:** Chạy `npm audit` (không có `--omit=dev`).
- **Thực tế:** Còn 13 cảnh báo (1 CRITICAL `cross-spawn` thuộc chuỗi dev tooling, 12 MODERATE gồm `node_modules/sharp/node_modules/semver`). Production runtime (`npm audit --omit=dev --audit-level=high`) **đã PASS (exit 0)**.
- **Phương án khắc phục:** Nâng `devDependencies` (kiểm tra breaking change của `shadcn` / `eslint` / `typescript-eslint`) và theo dõi bản cập nhật `sharp` mới.

### `BUG-019` — Ghi chú cấu hình & nợ kỹ thuật *(INFO)*
- `SITE_UNLOCK_SECRET` trong `.env` đang để trống (fallback `JWT_SECRET`); nên tạo secret riêng >= 32 ký tự trên production.
- `CLOUDFLARE_API_TOKEN` đang để trống (chỉ cần nếu dùng CLI purge/deploy Worker).
- Docs drift: `docs/TOOLS_AND_INFRA.md` còn nhắc `gsap`, `goey-toast`, `framer-motion`; `docs/PROJECT_PROGRESS.md` & `TESTING_MONITORING.md` còn ghi `280` unit tests (thực tế `288/288`).
- Unused files/deps: `PostDetail.tsx`, `Sidebar.tsx`, `Footer.tsx`, `ui/card.tsx`, `ui/form.tsx`; `cn` (npm pkg), `@hookform/resolvers`, `react-hook-form`, `@types/bcryptjs` nằm ở `dependencies`.
- `PUT /api/auth/me`: chưa xóa ảnh avatar cũ trên Drive khi user upload avatar mới (có thể gây rác dung lượng lâu dài).
- `POST /api/auth/login`: chưa `resetAttempts` khi user đúng mật khẩu nhưng chưa xác thực email (`403`).

### `BUG-020` — Quan sát `POST /api/auth/login [200]` lặp trong tab cũ *(INFO — NOT REPRODUCED)*
- Hai request `POST /api/auth/login [200]` được ghi nhận ở lần chạy trình duyệt đầu tiên khi tab chia sẻ chưa tách hoàn toàn / trước khi tác vụ bị hủy. Đã kiểm tra mã nguồn `AuthDialog.tsx` (không có auto-submit login) và re-test trong context sạch `qa-recheck` → không tái lập.

### `BUG-021` — Tối ưu nhỏ về tài nguyên, DOM warning & OG metadata *(PARTIAL)*
- **`[DOM] Multiple forms should be contained in their own form elements` *(FIXED)*:** Đã gỡ cặp input giả `fake_usernameremembered` / `fake_passwordremembered` trong `AuthDialog.tsx`; Chrome Console (`verbose`/`warn`/`error`/`info`/`log`) không còn cảnh báo trên cả Đăng nhập và Đăng ký.
- **Fetch lặp `favicon.ico` *(IMPROVED)*:** Đã xóa `src/app/favicon.ico` trùng SHA-256 với `public/favicon.ico` và gỡ `shortcut: "/favicon.ico"` khỏi `src/app/layout.tsx` (HTML `/` chỉ còn 1 thẻ `<link rel="icon" href="/favicon.ico" sizes="any"/>`). Số request trên `/` guest dev giảm từ `7–12` xuống `5` request cache (`HTTP 200`, `transferSize: 0`).
- **Còn ghi nhận:** Cảnh báo preload font `SFPRODISPLAY*.woff2` trên `/` dev mode (do `SitePreloader`) và OG title công khai trên `/posts/[public]` (có chủ đích cho preview chia sẻ).

### `BUG-022` — Route không tồn tại trả `307 /unlock` thay vì HTTP `404` *(FIXED)*
- **Module:** `src/proxy.ts`, `src/proxy.test.ts`
- **Khắc phục:** Thêm `isPrivatePath(pathname)` chỉ áp dụng cổng `UNLOCK_PIN` cho `/admin`, `/admin/*`, `/products`, `/products/*`; các đường dẫn lạ đi tiếp tới `not-found.tsx` trả HTTP **`404`** thật.
- **Lưu ý bảo mật (trade-off):** Việc trả `404` thật cho phép phân biệt route tồn tại với route không tồn tại; mọi trang nội bộ mới trong tương lai phải được khai báo vào `isPrivatePath` và kiểm tra server-side.
- **Kiểm chứng:** `GET /nonexistent-qa-404-check`, `/admin-other`, `/products-other` đều trả HTTP **`404`**; `/admin` và `/products` vẫn `307`; `src/proxy.test.ts` pass toàn bộ.
