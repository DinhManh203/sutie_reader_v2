# FIX REPORT — Sutie Reader (Lubu Corp)

> **Ngày thực hiện:** `2026-12-25`  
> **Lưu ý về thay đổi song song trong workspace:** Trong quá trình kiểm thử, repo có sẵn các chỉnh sửa biên tập copy tiếng Việt trên ~80 file (`git status` không thuộc đợt QA này). Báo cáo dưới đây liệt kê **chính xác** các tệp và lỗi do quy trình QA Phase 5 trực tiếp sửa đổi và kiểm chứng regression.

---

## 1. Danh Sách Tệp Đã Chỉnh Sửa / Tạo Mới Trong Phase 5

| Tệp | Bug ID | Nguyên nhân & Cách khắc phục |
| :--- | :---: | :--- |
| `package.json`, `package-lock.json` | `BUG-001`, `BUG-002` | Nâng `mongodb` từ `7.6.0` → `7.9.1` và `mongoose` từ `^9.2.1` → `^9.13.6` để vá 1 CRITICAL + 1 HIGH production vulnerability (giữ đúng ràng buộc `"mongodb": "~7.9"` của Mongoose). |
| `src/app/api/og-image/[postId]/route.ts` | `BUG-003` | Thay `Buffer.from(await upstream.arrayBuffer())` bằng hàm streaming `readResponseBufferWithLimit(upstream, MAX_OG_UPSTREAM_BYTES)` để hủy đọc ngay khi vượt 25MB. |
| `src/app/api/telegram/log/route.ts` | `BUG-004` | Pre-check header `content-length` và đo kích thước bằng `Buffer.byteLength(rawBody, 'utf8')` thay vì `rawBody.length` (UTF-16). |
| `src/app/api/donate/invoices/route.ts` | `BUG-004` | Pre-check header `content-length` trước khi đọc `await request.text()`. |
| `src/app/api/telegram/progress/route.ts` | `BUG-011` | Bắt lỗi parse JSON trả `400`; trả HTTP `500` với thông báo an toàn khi lỗi hệ thống (trước đây trả `200` + lộ raw `errorMsg`). |
| `src/app/api/admin/donations/route.ts` | `BUG-011` | Truyền `user: await getAuthUser(request)` vào `logApiAction` khi `DELETE /api/admin/donations`. |
| `src/app/api/posts/[id]/chapters/route.ts` | `BUG-011` | Thêm `Cache-Control: private, no-store` cho `GET` và chuẩn hóa fallback `'Chuong '` → `'Chương '`. |
| `src/app/api/posts/route.ts`, `src/app/api/posts/[id]/route.ts` | `BUG-011` | Chuẩn hóa fallback `'Chuong '` → `'Chương '`. |
| `src/lib/telegramLogger.ts` | `BUG-011` | Đổi `sensitiveKeys` exact-match `Set` trong `sanitizeData()` sang regex nhận diện khóa ghép (`refreshToken`, `accessToken`, `clientSecret`, `apiKey`, `site_access_token`...). |
| `src/lib/security.test.ts` | `BUG-011` | Thêm suite `25` kiểm thử hồi quy cho `sanitizeData()` với các khóa nhạy cảm ghép. |
| `src/components/AuthDialog.tsx` | `BUG-005`, `BUG-008` | Thêm kiểm `!name.trim()`, `!email.trim()`, `!password` trước khi kiểm độ mạnh mật khẩu ở tab Đăng ký; thêm `role="alert"` / `aria-live="assertive"` (`text-red-600 dark:text-red-400`) cho lỗi và `role="status"` cho thành công. |
| `src/components/SiteNav.tsx` | `BUG-007` | Thêm listener phím `Escape` để đóng mobile drawer. |
| `src/components/ThemeToggle.tsx` | `BUG-009` | Trả placeholder `h-8 w-8` ẩn thay vì `null` trước khi mount để tránh CLS trên header. |
| `src/components/animate-ui/primitives/animate/scroll-progress.tsx` | `BUG-009` | Gọi `updateProgressOnResize()` ngay khi mount và `scale.jump(0)` khi `maxScroll <= 0` để tránh chớp vạch header trên trang không cuộn. |
| `src/app/contact/page.tsx` | `BUG-006`, `BUG-008` | Đổi `<Link passHref><Button>` thành `<Link className={cn(buttonVariants(...))}>` (hết nested interactive element); thêm `autoComplete="name"` & `autoComplete="email"`. |
| `src/app/contact/layout.tsx` *(mới)*, `src/app/unlock/layout.tsx` *(mới)* | `BUG-008` | Thêm `metadata` cho route client `/contact` và `/unlock` (`robots: noindex` cho `/unlock`). *(Lưu ý: workspace song song đã bổ sung `title` `"Liên hệ – Sutie Reader"` / `"Mở khóa bằng mã PIN – Sutie Reader"`.)* |
| `src/app/unlock/page.tsx` | `BUG-008` | Bọc thẻ chính trong `<main id="main-content">` và thêm `id="site-unlock-pin"`, `name="pin"` vào input PIN ẩn. |
| `src/app/donate/DonateClient.tsx` | `BUG-008` | Đổi wrapper chính sang `<main id="main-content">`, thêm `aria-pressed={isActive}` cho preset số tiền, thêm `placeholder:font-normal` cho ô tên/số tiền. |
| `src/app/HomeClient.tsx` | `BUG-008` | Đổi màn hình khóa guest `/` sang `<main id="main-content">` kèm `<h1 className="sr-only">`. |
| `src/app/posts/[id]/PostDetailClient.tsx` | `BUG-008` | Đổi các màn hình cổng (chưa đăng nhập, từ chối quyền, cảnh báo 18+) sang `<main id="main-content">`. |
| `src/app/not-found.tsx`, `src/app/error.tsx` | `BUG-008` | Đổi wrapper ngoài sang `<main id="main-content">`. |
| `src/app/admin/tabs/PostsTab.tsx` | `BUG-010` | Tăng tag chip bảng desktop từ `min-h-5` (`20px`) lên `min-h-6` (`24px`, WCAG 2.2 Target Size). |
| `src/app/admin/tabs/UsersTab.tsx` | `BUG-010` | Gắn `disabled={isCurrentUser}` và style mờ/chú thích rõ cho nút xóa trên dòng chính tài khoản admin đang đăng nhập. |
| `src/components/SitePreloader.tsx` | `BUG-010` | Quản lý `unmountTimer` qua `unmountTimerRef` và `clearTimeout` khi unmount. |

---

## 1.5. Đợt Sửa Bổ Sung (Mục 1, 4, 5, 6 — Giữ Nguyên Mục 2 & 3 Theo Yêu Cầu)

| Tệp | Bug ID | Nguyên nhân & Cách khắc phục |
| :--- | :---: | :--- |
| `src/proxy.ts`, `src/proxy.test.ts` | `BUG-022` (Mục 1) | Thêm `isPrivatePath()` chỉ chặn `UNLOCK_PIN` cho `/admin`, `/admin/*`, `/products`, `/products/*`, giúp route không tồn tại trả HTTP `404` thật qua `not-found.tsx`. Cập nhật test trỏ tới `/products` (kèm session hợp lệ) và thêm test đảm bảo `/anything`, `/nonexistent-route`, `/admin-other`, `/products-other` đi qua proxy. |
| `src/components/animate-ui/primitives/animate/scroll-progress.tsx`, `src/components/SiteNav.tsx` | `BUG-015` (Mục 4) | Bổ sung `visibility` (`opacity: 0` khi `maxScroll <= 1 || scrollTop <= 1`), `maxScrollRef`, `ResizeObserver`, `scroll` listener và `scale.jump(0)`; thêm `pointer-events-none` cho `<ScrollProgress>`. |
| `src/app/unlock/page.tsx` | `BUG-014` (Mục 5) | Thay `disabled:opacity-50` bằng `border border-transparent ... disabled:opacity-100 disabled:bg-muted disabled:text-foreground/65 disabled:border-border disabled:shadow-none` (Dark `6.93:1`, Light `6.19:1`). |
| `src/app/favicon.ico` *(đã xóa)*, `src/app/layout.tsx`, `src/components/AuthDialog.tsx` | `BUG-021` (Mục 6) | Xóa `src/app/favicon.ico` trùng SHA-256 với `public/favicon.ico`; bỏ `shortcut: "/favicon.ico"` và thêm `sizes: "any"`; gỡ cặp input giả `fake_usernameremembered` / `fake_passwordremembered` trong `AuthDialog.tsx` để loại bỏ cảnh báo `[DOM] Multiple forms...`. |

---

## 2. Kết Quả Regression Testing (Sau Sửa)

| Kiểm tra | Kết quả | Bằng chứng |
| :--- | :---: | :--- |
| `npm audit --omit=dev --audit-level=high` | **PASS** | Exit `0` (0 CRITICAL, 0 HIGH; còn 1 MODERATE `sharp/semver`). |
| `npm test` | **PASS** | **289/289 pass**, 89 suites, 0 fail, 0 skipped. |
| `npm run lint` | **PASS** | `eslint src` exit `0`. |
| `node scripts/check-mojibake.mjs` | **PASS** | `Mojibake check passed.` |
| `npm run build` | **PASS** | Turbopack compile `24.4s`, TypeScript `46s`, 23/23 static pages, `ƒ Proxy (Middleware)`. |
| `npx tsc --noEmit` | **PASS** | Exit `0`. |
| HTTP Probe (`:3000` dev) | **PASS** | `/nonexistent-qa-404-check`, `/admin-other`, `/products-other` → `404`; `/admin`, `/products` → `307`; `/favicon.ico` → `200`; HTML `/` còn đúng 1 thẻ `<link rel="icon" href="/favicon.ico" sizes="any"/>`. |
| Production Probes (`:3001`) | **PASS** | CSP production bỏ `'unsafe-eval'`; `GET /api/posts` (10 bài) & `/api/tags` chạy chuẩn trên `mongodb@7.9.1` + `mongoose@9.13.6`; `TG LOG` chuỗi 9KB+ UTF-8 trả `413`; `/chapters` có `Cache-Control: private, no-store`; `/contact` hết `<a...><button`; `/unlock` có `id="site-unlock-pin"` & `name="pin"`; `/donate` có `aria-pressed`. |
| Chrome Re-Verification (`qa-verify-fixes`) | **PASS / PARTIAL** | Mục 1 (`404`), Mục 4 (`/donate` Dark mode `opacity: 0` / `scaleX: 0` ở top, `opacity: 1` khi cuộn), Mục 5 (`/unlock` Dark `6.93:1`, Light `6.19:1`), và `[DOM] Multiple forms` (0 warning) đều **PASS**. `/favicon.ico` giảm từ `7–12` xuống `5` request cache (`transferSize: 0`) trên `/` dev. |
| Microsoft Edge Headless (`:3001`) | **PASS** | 4/4 route (`/contact`, `/donate`, `/unlock`, `/posts/[id]`) render đủ `<title>`, `<main>`, `<h1>`. |
| Lighthouse `13.9.1` Production (`:3001`) | **PASS** | Performance `97–100`, A11y `96–100`, SEO `100` trên `/`, `/contact`, `/donate`, `CLS = 0` trên 4/5 route. |

---

## 3. Những Vấn Đề Còn Tồn Đọng (Chưa Sửa — Để Người Dùng Xem Xét)

1. **`BUG-012` (MEDIUM):** Soft 404 (HTTP `200` + `noindex`) trên `/posts/[missing]` do streaming Suspense từ `src/app/loading.tsx`.
2. **`BUG-013` (LOW — Mục 2, giữ nguyên theo yêu cầu):** Bong bóng thoại mascot `AuthDialog` còn che phần phải ô `Mật khẩu` (đặc biệt trên `375×812`).
3. **`BUG-016` (LOW):** `TypewriterPlaceholder` trên `/contact` đạt `4.17:1` (< `4.5:1`).
4. **`BUG-017` (LOW — Mục 3, giữ nguyên theo yêu cầu):** Placeholder ô email tab Đăng ký vẫn ghi `"Email hoặc tên đăng nhập"`.
5. **`BUG-018` (MEDIUM, dev-only):** `cross-spawn` (CRITICAL ở chuỗi devDependencies) và `sharp/semver` (MODERATE).
6. **`BUG-019` (INFO):** Nên tách `SITE_UNLOCK_SECRET` khỏi `JWT_SECRET`, dọn 5 component legacy & deps dư (`cn`, `@hookform/resolvers`, `react-hook-form`, `@types/bcryptjs`), cập nhật số test/deps trong `docs/`, dọn avatar cũ trên Drive khi đổi avatar, và chạy `npm run test:integration` khi có DB test.
7. **`BUG-021` (INFO còn lại):** `/favicon.ico` trên `/` dev còn 5 request từ cache (`0 B`) do trình duyệt/Next dev kiểm tra lại thẻ icon; còn preload font dev warning và OG title public trên `/posts/[public]`.
8. **Hạng mục chưa thể test thực:** 9 file `tests/integration/*.test.ts`, luồng E2E sau đăng nhập (Reader DRM, Bookmark, Admin 5 tabs, gửi Contact SMTP thật, tạo hóa đơn Donate & SePay webhook thật), Firefox và Safari/iOS Safari.
