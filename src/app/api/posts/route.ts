import { connectDB } from '@/lib/db';
import { Post } from '@/models/Post';
import { NextRequest, NextResponse } from 'next/server';
import { isAdmin, getAuthUser } from '@/lib/auth';
import { filterPostsForUser, getAccessibleChapterInfo } from '@/lib/permissions';
import { getPostChapters, type NormalizedPostChapter } from '@/lib/utils';
import { postSchema } from '@/lib/validations';
import { normalizeImages } from '@/lib/imageUrls';
import { invalidateApiCache } from '@/lib/api-cache';
import { getSharedPostsList } from '@/lib/postsCatalog';
import { logApiError, logApiAction } from '@/lib/telegramLogger';

export const maxDuration = 60;

type IncomingChapter = {
  title?: unknown;
  chapterNumber?: unknown;
  content?: unknown;
  images?: unknown;
  translator?: unknown;
  accessType?: unknown;
  sharedWith?: unknown;
};


const normalizeTags = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const rawTag of value) {
    if (typeof rawTag !== 'string') continue;
    const tag = rawTag.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!tag || tag.length > 30) continue;
    if (seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= 20) break;
  }
  return tags;
};

const normalizeChapter = (
  raw: IncomingChapter,
  index: number
): NormalizedPostChapter | null => {
  const content = typeof raw.content === 'string' ? raw.content.trim() : '';
  const images = normalizeImages(raw.images);

  if (!content && images.length === 0) {
    return null;
  }

  const rawNumber =
    typeof raw.chapterNumber === 'number' && Number.isFinite(raw.chapterNumber)
      ? Math.floor(raw.chapterNumber)
      : index + 1;
  const chapterNumber = rawNumber > 0 ? rawNumber : index + 1;
  const fallbackTitle = `Chuong ${chapterNumber}`;
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 120)
      : fallbackTitle;

  const translator =
    typeof raw.translator === 'string' && raw.translator.trim()
      ? raw.translator.trim().slice(0, 100)
      : '';

  const accessType =
    typeof raw.accessType === 'string' && ['inherit', 'restricted', 'public'].includes(raw.accessType)
      ? (raw.accessType as 'inherit' | 'restricted' | 'public')
      : 'inherit';

  const sharedWith = Array.isArray(raw.sharedWith) ? raw.sharedWith : [];

  return {
    title,
    chapterNumber,
    content,
    images,
    translator,
    accessType,
    sharedWith,
  };
};

const dedupeAndSortChapters = (
  chapters: NormalizedPostChapter[]
): NormalizedPostChapter[] => {
  const sorted = [...chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
  const usedNumbers = new Set<number>();
  return sorted.map((chapter) => {
    let chapterNumber = chapter.chapterNumber;
    while (usedNumbers.has(chapterNumber)) {
      chapterNumber += 1;
    }
    usedNumbers.add(chapterNumber);
    return {
      ...chapter,
      chapterNumber,
    };
  });
};

const normalizeIncomingChapters = (
  chaptersValue: unknown,
  legacyContent: unknown,
  legacyImages: unknown
): NormalizedPostChapter[] => {
  const chapters = Array.isArray(chaptersValue)
    ? (chaptersValue as IncomingChapter[])
        .map((chapter, index) => normalizeChapter(chapter, index))
        .filter((chapter): chapter is NormalizedPostChapter => chapter !== null)
    : [];

  if (chapters.length > 0) {
    return dedupeAndSortChapters(chapters);
  }

  const fallback = normalizeChapter(
    {
      title: 'Chuong 1',
      chapterNumber: 1,
      content: legacyContent,
      images: legacyImages,
    },
    0
  );

  return fallback ? [fallback] : [];
};

const toPlainPost = (postDoc: unknown): Record<string, unknown> => {
  if (postDoc && typeof postDoc === 'object') {
    const maybeDocument = postDoc as { toObject?: unknown };
    if (typeof maybeDocument.toObject === 'function') {
      return (maybeDocument.toObject as () => Record<string, unknown>)();
    }
    return postDoc as Record<string, unknown>;
  }
  return {};
};

const serializePost = (postDoc: unknown) => {
  const post = toPlainPost(postDoc);
  const chapters = getPostChapters(post);
  const firstChapter = chapters[0];

  return {
    ...post,
    chapters,
    chapterCount: chapters.length,
    content: firstChapter?.content || '',
    images: firstChapter?.images || [],
  };
};

import { signImageUrls } from '@/lib/image-signing';
import { pickAccessibleCoverImage, type ImageOwnerPost } from '@/lib/imageAccess';

export async function GET(request: NextRequest) {
  try {
    const [{ posts: allPosts, cacheHit }, user] = await Promise.all([
      getSharedPostsList(),
      getAuthUser(request),
    ]);
    const filteredPosts = filterPostsForUser(allPosts, user);

    const finalPosts = filteredPosts.map((post) => {
      const chapterInfo = getAccessibleChapterInfo(post, user);
      const accessibleCover = pickAccessibleCoverImage(post as unknown as ImageOwnerPost, user);
      // Ẩn sharedWith, chi tiết chapters riêng tư và coverImage nội bộ trước khi gửi về client
      const rest = { ...post };
      delete rest.sharedWith;
      delete rest.chapters;
      delete rest.coverImage;
      return {
        ...rest,
        accessibleChapterNumbers: chapterInfo.accessibleChapterNumbers,
        accessibleChapterLabel: chapterInfo.accessibleChapterLabel,
        isPartialAccess: chapterInfo.isPartialAccess,
        // Khách vãng lai chỉ thấy truyện công khai: dùng route OG công khai (ảnh bìa nhỏ), không lộ file id của Drive
        images: user
          ? (accessibleCover ? signImageUrls([accessibleCover], user.id, post._id) : [])
          : accessibleCover
            ? [`/api/og-image/${post._id}`]
            : [],
      };
    });

    return NextResponse.json(finalPosts, {
      headers: {
        'Cache-Control': 'private, no-cache, stale-while-revalidate=60',
        'X-Sutie-Cache': cacheHit ? 'HIT' : 'MISS',
      },
    });
  } catch (error) {
    console.error('Lỗi khi tải bài viết:', error);
    void logApiError({
      module: '[GET] /api/posts',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json({ error: 'Tải bài viết không thành công' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: 'Bạn không có quyền thực hiện hành động này' }, { status: 403 });
    }

    await connectDB();

    let body;
    try {
      body = await request.json();
    } catch {
      // Body không phải JSON hợp lệ là lỗi của client (400), không phải lỗi hệ thống (500)
      return NextResponse.json({ error: 'Dữ liệu JSON không hợp lệ' }, { status: 400 });
    }
    const parseResult = postSchema.safeParse(body);
    if (!parseResult.success) {
      const firstError = parseResult.error.issues[0]?.message || 'Dữ liệu bài viết không hợp lệ';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }
    const payload = parseResult.data;
    
    const rawTitle = typeof payload?.title === 'string' ? payload.title.trim() : '';
    const title = rawTitle.slice(0, 100);
    if (!title) {
      return NextResponse.json({ error: 'Tiêu đề là bắt buộc' }, { status: 400 });
    }

    const normalizedDescription =
      typeof payload?.description === 'string'
        ? payload.description.trim().slice(0, 300)
        : '';
    const normalizedTags = normalizeTags(payload?.tags);
    const normalizedAuthor =
      typeof payload?.author === 'string' && payload.author.trim()
        ? payload.author.trim()
        : 'Ẩn danh';
    const normalizedTranslator =
      typeof payload?.translator === 'string'
        ? payload.translator.trim().slice(0, 100)
        : '';
    const normalizedChapters = normalizeIncomingChapters(
      payload?.chapters,
      payload?.content,
      payload?.images
    );
    const firstChapter = normalizedChapters[0];

    const post = new Post({
      title,
      description: normalizedDescription,
      tags: normalizedTags,
      author: normalizedAuthor,
      translator: normalizedTranslator,
      chapters: normalizedChapters,
      content: firstChapter?.content || '',
      images: firstChapter?.images || [],
    });

    const savedPost = await post.save();
    await invalidateApiCache('posts:');

    // Ghi nhận log tạo truyện mới lên Telegram
    const authUser = await getAuthUser(request);
    void logApiAction({
      module: 'Quản lý truyện (Posts)',
      action: 'Tạo truyện mới',
      request,
      user: authUser,
      details: {
        'Tiêu đề': savedPost.title,
        'Tác giả': savedPost.author,
        'Số chương': normalizedChapters.length,
        'Thể loại': normalizedTags.join(', ') || 'Chưa phân loại',
      },
      level: 'success',
    });

    return NextResponse.json(serializePost(savedPost), { status: 201 });
  } catch (error) {
    console.error('Lỗi khi tạo bài viết:', error);
    void logApiError({
      module: '[POST] /api/posts',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json({ error: 'Tạo bài viết không thành công' }, { status: 500 });
  }
}
