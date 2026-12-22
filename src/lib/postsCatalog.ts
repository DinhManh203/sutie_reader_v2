import { connectDB } from '@/lib/db';
import { Post } from '@/models/Post';
import { getApiCache, setApiCache } from '@/lib/api-cache';

/**
 * Dùng chung một khóa cache danh sách truyện giữa SSR (`src/app/page.tsx`) và `GET /api/posts`.
 * - Được xóa tự động bởi cả `invalidateApiCache('posts:')` lẫn `invalidateApiCache('posts:catalog')`.
 * - TTL giữ 30s vì payload có chứa dữ liệu phân quyền (`sharedWith`), giúp instance khác đồng bộ nhanh khi đổi chia sẻ.
 */
export const POSTS_CATALOG_CACHE_KEY = 'posts:catalog:v2';
const POSTS_CATALOG_CACHE_TTL_MS = 30_000;

interface RawShare {
  email?: string;
  userId?: { toString(): string } | string | null;
}

interface RawChapter {
  chapterNumber?: number;
  title?: string;
  translator?: string;
  accessType?: 'inherit' | 'restricted' | 'public';
  sharedWith?: RawShare[];
  coverImage?: string | null;
}

export type CatalogPostItem = {
  _id: string;
  title: string;
  description: string;
  tags: string[];
  author: string;
  translator?: string;
  accessType?: 'restricted' | 'public';
  sharedWith?: Array<{ email: string; userId?: string }>;
  createdAt: string | Date;
  updatedAt?: string | Date;
  chapterCount: number;
  coverImage?: string | null;
  chapters?: Array<{
    chapterNumber?: number;
    title?: string;
    translator?: string;
    accessType?: 'inherit' | 'restricted' | 'public';
    sharedWith?: Array<{ email?: string; userId?: string }>;
    coverImage?: string | null;
  }>;
  images: string[];
  accessibleChapterNumbers?: number[];
  accessibleChapterLabel?: string;
  isPartialAccess?: boolean;
};

export async function getSharedPostsList(): Promise<{ posts: CatalogPostItem[]; cacheHit: boolean }> {
  const cachedPosts = await getApiCache<CatalogPostItem[]>(POSTS_CATALOG_CACHE_KEY);
  if (cachedPosts) {
    return { posts: cachedPosts, cacheHit: true };
  }

  await connectDB();
  const posts = await Post.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $project: {
        title: 1,
        description: 1,
        tags: 1,
        author: 1,
        translator: 1,
        accessType: 1,
        sharedWith: 1,
        createdAt: 1,
        updatedAt: 1,
        coverImage: { $arrayElemAt: ['$images', 0] },
        chapterCount: { $size: { $ifNull: ['$chapters', []] } },
        chapters: {
          $map: {
            input: { $ifNull: ['$chapters', []] },
            as: 'c',
            in: {
              chapterNumber: '$$c.chapterNumber',
              title: '$$c.title',
              translator: '$$c.translator',
              accessType: '$$c.accessType',
              sharedWith: '$$c.sharedWith',
              coverImage: { $arrayElemAt: ['$$c.images', 0] },
            },
          },
        },
      },
    },
  ]);

  const normalized: CatalogPostItem[] = posts.map((post) => {
    const coverImage =
      typeof post.coverImage === 'string' && post.coverImage.trim() ? post.coverImage : '';

    return {
      _id: post._id.toString(),
      title: post.title,
      description: post.description || '',
      tags: post.tags || [],
      author: post.author || 'Ẩn danh',
      translator: post.translator || '',
      accessType: post.accessType || 'restricted',
      sharedWith: Array.isArray(post.sharedWith)
        ? post.sharedWith.map((s: RawShare) => ({
            email: s.email || '',
            userId: s.userId ? s.userId.toString() : undefined,
          }))
        : [],
      chapters: Array.isArray(post.chapters)
        ? post.chapters.map((ch: RawChapter) => ({
            chapterNumber: ch.chapterNumber,
            title: ch.title,
            translator: ch.translator,
            accessType: ch.accessType,
            sharedWith: Array.isArray(ch.sharedWith)
              ? ch.sharedWith.map((s: RawShare) => ({
                  email: s.email,
                  userId: s.userId ? s.userId.toString() : undefined,
                }))
              : [],
            coverImage:
              typeof ch.coverImage === 'string' && ch.coverImage.trim() ? ch.coverImage.trim() : '',
          }))
        : [],
      createdAt: post.createdAt instanceof Date ? post.createdAt.toISOString() : post.createdAt,
      updatedAt: post.updatedAt instanceof Date ? post.updatedAt.toISOString() : post.updatedAt,
      chapterCount: post.chapterCount,
      coverImage,
      images: coverImage ? [coverImage] : [],
    };
  });

  await setApiCache(POSTS_CATALOG_CACHE_KEY, normalized, POSTS_CATALOG_CACHE_TTL_MS);
  return { posts: normalized, cacheHit: false };
}
