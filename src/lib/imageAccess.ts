import { extractDriveImageId } from '@/lib/utils';
import {
  canViewChapter,
  canViewPost,
  type AuthUserContext,
  type ChapterContext,
  type PostContext,
} from '@/lib/permissions';

export interface ImageChapter extends ChapterContext {
  images?: unknown;
  coverImage?: string | null;
}

export interface ImageOwnerPost extends PostContext {
  images?: unknown;
  coverImage?: string | null;
  chapters?: ImageChapter[];
}

export interface ImageLocation {
  found: boolean;
  chapter: ImageChapter | null;
  isCover: boolean;
}

function firstString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (!Array.isArray(value)) return '';
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) return item.trim();
  }
  return '';
}

function getChapterCover(chapter: ImageChapter): string {
  if (typeof chapter.coverImage === 'string' && chapter.coverImage.trim()) {
    return chapter.coverImage.trim();
  }
  return firstString(chapter.images);
}

function toIds(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .filter((img): img is string => typeof img === 'string')
    .map((img) => extractDriveImageId(img))
    .filter((id): id is string => Boolean(id));
}

function findOwnerChapterById(chapters: ImageChapter[], imageId: string): ImageChapter | null {
  return (
    chapters.find((ch) => {
      if (Array.isArray(ch.images) && toIds(ch.images).includes(imageId)) return true;
      const chCoverId = typeof ch.coverImage === 'string' ? extractDriveImageId(ch.coverImage) : null;
      return chCoverId === imageId;
    }) ?? null
  );
}

/**
 * Chọn ảnh bìa đầu tiên mà người dùng thực sự có quyền xem (dùng chung cho SSR trang chủ,
 * `/api/posts`, `/api/bookmarks` và `authorizeThumbnailImage`).
 * Nếu `post.images[0]` thuộc chương đang bị khóa (ví dụ chỉ mở công khai từ Chương 2),
 * tự lùi về ảnh đầu tiên của chương đầu tiên mà người dùng đọc được.
 */
export function pickAccessibleCoverImage(
  post: ImageOwnerPost,
  user: AuthUserContext | null | undefined
): string {
  const chapters = Array.isArray(post.chapters) ? post.chapters : [];
  const topLevelCover = firstString(post.coverImage) || firstString(post.images);

  if (user?.role === 'admin') {
    if (topLevelCover) return topLevelCover;
    for (const ch of chapters) {
      const candidate = getChapterCover(ch);
      if (candidate) return candidate;
    }
    return '';
  }

  if (!canViewPost(user, post).allowed) return '';
  if (chapters.length === 0) return topLevelCover;

  if (topLevelCover) {
    const topLevelId = extractDriveImageId(topLevelCover);
    const ownerChapter = topLevelId ? findOwnerChapterById(chapters, topLevelId) : null;
    if (!ownerChapter || canViewChapter(user, post, ownerChapter).allowed) {
      return topLevelCover;
    }
  }

  for (const ch of chapters) {
    if (!canViewChapter(user, post, ch).allowed) continue;
    const candidate = getChapterCover(ch);
    if (candidate) return candidate;
  }

  return '';
}

/** Xác định ảnh `imageId` thuộc chương nào của bài (so khớp chính xác theo file id, không so chuỗi con). */
export function locateImageInPost(post: ImageOwnerPost, imageId: string): ImageLocation {
  const chapters = Array.isArray(post.chapters) ? post.chapters : [];
  const chapter = chapters.find((ch) => toIds(ch.images).includes(imageId)) ?? null;
  const topLevelIds = toIds(post.images);

  const coverId = topLevelIds[0] ?? toIds(chapters[0]?.images)[0];

  return {
    found: Boolean(chapter) || topLevelIds.includes(imageId),
    chapter,
    isCover: coverId === imageId,
  };
}

/**
 * Kiểm tra quyền nhận ảnh thumbnail không xáo trộn (`?thumb=1` / `?type=thumb`).
 * - Chỉ ảnh bìa hợp lệ mà người dùng được phép xem (`pickAccessibleCoverImage`) mới được trả thumbnail không xáo trộn.
 * - Phải có quyền xem truyện (`canViewPost`) và đúng chương chứa ảnh (`canViewChapter`).
 */
export function authorizeThumbnailImage(
  user: AuthUserContext,
  post: ImageOwnerPost | null,
  imageId: string
): boolean {
  if (!post) return false;
  if (user.role === 'admin') return true;

  const location = locateImageInPost(post, imageId);
  if (!location.found) return false;

  if (!canViewPost(user, post).allowed) return false;

  if (location.chapter && !canViewChapter(user, post, location.chapter).allowed) {
    return false;
  }

  const allowedCover = pickAccessibleCoverImage(post, user);
  const allowedCoverId = allowedCover ? extractDriveImageId(allowedCover) : null;
  return Boolean(allowedCoverId && allowedCoverId === imageId);
}

/**
 * Quyết định tài khoản non-admin (`guest` hoặc `user`) có được xem ảnh hay không.
 * - Ảnh bắt buộc phải thuộc bài đã chọn (không tin `pid` từ client): nếu không tìm thấy thì từ chối.
 * - Khi xin thumbnail (`thumb: true`): ủy quyền cho `authorizeThumbnailImage` (chỉ cho phép ảnh bìa hợp lệ).
 * - Khi đọc ảnh thường: kiểm quyền theo chương nếu ảnh thuộc chương (`canViewChapter` chặn chương `restricted` với cả `user`),
 *   ngược lại kiểm quyền xem bài (`canViewPost`).
 */
export function authorizeGuestImage(
  user: AuthUserContext,
  post: ImageOwnerPost | null,
  imageId: string,
  { thumb }: { thumb: boolean }
): boolean {
  if (!post) return false;

  if (thumb) {
    return authorizeThumbnailImage(user, post, imageId);
  }

  const location = locateImageInPost(post, imageId);
  if (!location.found) return false;

  if (location.chapter) {
    return canViewChapter(user, post, location.chapter).allowed;
  }

  return canViewPost(user, post).allowed;
}

/** Alias ngữ nghĩa rõ ràng cho mọi tài khoản không phải admin (`guest` và `user`). */
export const authorizeReaderImage = authorizeGuestImage;
