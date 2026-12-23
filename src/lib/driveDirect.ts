import type { drive_v3 } from 'googleapis';
import { detectImageType, IMAGE_MIME_BY_TYPE } from './imageMagic';
import { extractDriveImageId } from './utils';

export interface DirectDriveClient {
  files: {
    get(
      params: { fileId: string; alt?: 'media'; fields?: string; supportsAllDrives: boolean },
      options?: { responseType?: 'arraybuffer'; signal?: AbortSignal }
    ): Promise<{ data: unknown }>;
    delete?(
      params: { fileId: string; supportsAllDrives: boolean },
      options?: { signal?: AbortSignal }
    ): Promise<unknown>;
    update?(
      params: { fileId: string; requestBody: { name: string }; supportsAllDrives: boolean },
      options?: { signal?: AbortSignal }
    ): Promise<unknown>;
  };
}

const DRIVE_FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const DRIVE_FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,}$/;
const MAX_FOLDER_DEPTH = 3;
/** Thư mục cha đã xác minh nằm trong thư mục gốc truyện (giảm số lần gọi Drive API) */
const allowedFolderCache = new Set<string>();

type DriveFileMeta = {
  id?: string;
  name?: string;
  mimeType?: string;
  parents?: string[];
  trashed?: boolean;
  appProperties?: Record<string, string>;
};

const EXT_BY_IMAGE_MIME: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

function isComicImageMeta(meta: DriveFileMeta): boolean {
  return Boolean(
    meta.mimeType &&
    meta.mimeType !== DRIVE_FOLDER_MIME_TYPE &&
    meta.mimeType.startsWith('image/') &&
    meta.appProperties?.sutieKind !== 'avatar'
  );
}

function resolveRenamedFileName(targetBaseName: string, currentName?: string, mimeType?: string): string {
  const extMatch = typeof currentName === 'string' ? currentName.match(/\.([a-zA-Z0-9]{1,8})$/) : null;
  const ext = extMatch ? extMatch[1].toLowerCase() : (mimeType && EXT_BY_IMAGE_MIME[mimeType.toLowerCase()]) || 'webp';
  return `${targetBaseName}.${ext}`;
}

/** Thư mục gốc chứa ảnh truyện, cùng quy tắc với Cloudflare Worker (chấp nhận cả URL thư mục Drive) */
export function getDriveRootFolderId(): string | null {
  const raw = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!raw) return null;
  const match = raw.match(/(?:folders\/|id=)([a-zA-Z0-9_-]+)/);
  return match ? match[1] : raw;
}

async function getFileMeta(drive: DirectDriveClient, fileId: string, signal: AbortSignal): Promise<DriveFileMeta> {
  const res = await drive.files.get(
    { fileId, fields: 'id,name,mimeType,parents,trashed,appProperties', supportsAllDrives: true },
    { signal }
  );
  return (res.data || {}) as DriveFileMeta;
}

/**
 * Giống `fileIsInAllowedFolder` của Worker: file phải nằm trong thư mục gốc truyện (tối đa 3 cấp thư mục con).
 * Không có bước này, nhánh cứu cánh sẽ đọc được BẤT KỲ ảnh nào trong tài khoản Google Drive.
 */
async function isInAllowedFolder(
  drive: DirectDriveClient,
  rootFolderId: string,
  meta: DriveFileMeta,
  signal: AbortSignal,
  depth = 1
): Promise<boolean> {
  const parents = Array.isArray(meta.parents) ? meta.parents : [];
  if (parents.some((id) => id === rootFolderId || allowedFolderCache.has(id))) return true;
  if (depth >= MAX_FOLDER_DEPTH) return false;

  for (const parentId of parents) {
    const parent = await getFileMeta(drive, parentId, signal).catch(() => null);
    if (parent && !parent.trashed && parent.mimeType === DRIVE_FOLDER_MIME_TYPE) {
      if (await isInAllowedFolder(drive, rootFolderId, parent, signal, depth + 1)) {
        allowedFolderCache.add(parentId);
        if (allowedFolderCache.size > 2000) {
          const oldest = allowedFolderCache.values().next().value;
          if (oldest !== undefined) allowedFolderCache.delete(oldest);
        }
        return true;
      }
    }
  }
  return false;
}

export interface DirectDriveError extends Error {
  status?: number;
  code?: number;
}

function createDirectDriveError(message: string, status: number): DirectDriveError {
  const err: DirectDriveError = new Error(message);
  err.status = status;
  return err;
}

let cachedDriveService: drive_v3.Drive | null = null;

export function isDirectDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  );
}

export async function getDirectDriveService() {
  if (cachedDriveService) return cachedDriveService;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) return null;

  const { google } = await import('googleapis');
  const oAuth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    'https://developers.google.com/oauthplayground'
  );
  oAuth2Client.setCredentials({ refresh_token: refreshToken });

  cachedDriveService = google.drive({ version: 'v3', auth: oAuth2Client });
  return cachedDriveService;
}

export type DirectDriveImageResult = {
  rawBuffer: Buffer;
  upstreamType: string;
};

/**
 * Tải trực tiếp file ảnh từ Google Drive API qua OAuth2.
 * Dùng làm lớp cứu cánh (fallback) tin cậy cao khi Cloudflare Worker gặp sự cố mạng hoặc timeout.
 */
export async function fetchDirectDriveImageBuffer(
  fileId: string,
  options: { timeoutMs?: number; maxBytes?: number; driveInstance?: DirectDriveClient; rootFolderId?: string | null } = {}
): Promise<DirectDriveImageResult | null> {
  const drive: DirectDriveClient | null = options.driveInstance || (await getDirectDriveService());
  if (!drive) return null;
  // Fail-closed: không biết thư mục gốc thì không thể kiểm tra phạm vi -> không dùng nhánh cứu cánh
  const rootFolderId = options.rootFolderId === undefined ? getDriveRootFolderId() : options.rootFolderId;
  if (!rootFolderId) return null;

  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxBytes = options.maxBytes ?? 25 * 1024 * 1024;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const meta = await getFileMeta(drive, fileId, controller.signal);
    if (meta.trashed) {
      throw createDirectDriveError('Image not found', 404);
    }
    if (!(await isInAllowedFolder(drive, rootFolderId, meta, controller.signal))) {
      throw createDirectDriveError('Forbidden', 403);
    }

    const res = await drive.files.get(
      { fileId, alt: 'media', supportsAllDrives: true },
      { responseType: 'arraybuffer', signal: controller.signal }
    );

    const rawBuffer = Buffer.isBuffer(res.data)
      ? res.data
      : Buffer.from(res.data as ArrayBuffer);
    if (rawBuffer.length > maxBytes) {
      throw createDirectDriveError('Image too large', 413);
    }

    const detected = detectImageType(rawBuffer);
    if (!detected) {
      throw createDirectDriveError('Unsupported media type', 415);
    }

    return {
      rawBuffer,
      upstreamType: IMAGE_MIME_BY_TYPE[detected] || 'image/webp',
    };
  } catch (error: unknown) {
    const driveErr = error as { status?: number; code?: number; message?: string } | null;
    if (driveErr?.status === 404 || driveErr?.code === 404) {
      throw createDirectDriveError('Image not found', 404);
    }
    if (driveErr?.status === 403 || driveErr?.status === 413 || driveErr?.status === 415) {
      throw error;
    }
    console.warn(`[DirectDrive] Direct fetch failed for ${fileId}:`, driveErr?.message || error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type DeleteDriveFilesResult = {
  deleted: string[];
  skipped: string[];
  failed: string[];
};

/**
 * Xóa vĩnh viễn các file ảnh đã bị gỡ khỏi bài viết trên Google Drive.
 * Fail-closed: chỉ xóa file `image/*` không phải thư mục/avatar và phải nằm trong `GOOGLE_DRIVE_FOLDER_ID`.
 */
export async function deleteDriveImageFiles(
  fileIds: string[],
  options: {
    concurrency?: number;
    timeoutMs?: number;
    driveInstance?: DirectDriveClient;
    rootFolderId?: string | null;
  } = {}
): Promise<DeleteDriveFilesResult> {
  const uniqueIds = [...new Set(fileIds.filter((id) => DRIVE_FILE_ID_PATTERN.test(id)))];
  if (uniqueIds.length === 0) {
    return { deleted: [], skipped: [], failed: [] };
  }

  const drive: DirectDriveClient | null = options.driveInstance || (await getDirectDriveService());
  const rootFolderId = options.rootFolderId === undefined ? getDriveRootFolderId() : options.rootFolderId;
  if (!drive || !rootFolderId || typeof drive.files.delete !== 'function') {
    return { deleted: [], skipped: uniqueIds, failed: [] };
  }

  const timeoutMs = options.timeoutMs ?? 10_000;
  const concurrency = Math.min(Math.max(Math.floor(options.concurrency ?? 4), 1), 8);
  const deleted: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];

  let cursor = 0;
  const worker = async () => {
    while (cursor < uniqueIds.length) {
      const fileId = uniqueIds[cursor++];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const meta = await getFileMeta(drive, fileId, controller.signal);
        if (!isComicImageMeta(meta)) {
          console.warn(`[DirectDrive] Skipping non-comic delete for ${fileId} (mime=${meta.mimeType || 'unknown'})`);
          skipped.push(fileId);
          continue;
        }
        if (!(await isInAllowedFolder(drive, rootFolderId, meta, controller.signal))) {
          console.warn(`[DirectDrive] Skipping delete outside allowed folder for ${fileId}`);
          skipped.push(fileId);
          continue;
        }
        await drive.files.delete!({ fileId, supportsAllDrives: true }, { signal: controller.signal });
        deleted.push(fileId);
      } catch (error: unknown) {
        const driveErr = error as { status?: number; code?: number; message?: string } | null;
        if (driveErr?.status === 404 || driveErr?.code === 404) {
          skipped.push(fileId);
        } else {
          console.warn(`[DirectDrive] Failed to delete ${fileId}:`, driveErr?.message || error);
          failed.push(fileId);
        }
      } finally {
        clearTimeout(timer);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, uniqueIds.length) }, () => worker()));
  return { deleted, skipped, failed };
}

export type DriveImageRenameItem = {
  fileId: string;
  targetBaseName: string;
};

export type RenameDriveFilesResult = {
  renamed: string[];
  skipped: string[];
  failed: string[];
};

/**
 * Lập danh sách ảnh cũ trên Drive cần đổi tên để khớp thứ tự mới của chương
 * (vd. chèn ảnh vào vị trí 31 trên chương 32 trang -> ảnh cũ 31, 32 đổi thành _032, _033).
 * Bỏ qua ảnh không đổi vị trí và ảnh mới upload (client đã đặt tên đúng theo vị trí mới).
 */
export function planChapterImageRenames(options: {
  oldImages?: readonly string[];
  nextImages?: readonly string[];
  sanitizedTitle: string;
  chapterNumber: number;
  chapterNumberChanged?: boolean;
}): DriveImageRenameItem[] {
  const { oldImages = [], nextImages = [], sanitizedTitle, chapterNumber, chapterNumberChanged = false } = options;
  if (nextImages.length === 0) return [];

  const oldIndexMap = new Map<string, number>();
  oldImages.forEach((url, idx) => {
    const id = extractDriveImageId(url);
    if (id && !oldIndexMap.has(id)) oldIndexMap.set(id, idx);
  });

  const safeTitle = sanitizedTitle || 'truyen';
  const padWidth = Math.max(3, String(nextImages.length).length);
  const seen = new Set<string>();
  const renames: DriveImageRenameItem[] = [];

  nextImages.forEach((url, idx) => {
    const fileId = extractDriveImageId(url);
    if (!fileId || seen.has(fileId)) return;
    seen.add(fileId);

    const prevIdx = oldIndexMap.get(fileId);
    if (prevIdx === undefined) return;
    if (!chapterNumberChanged && prevIdx === idx) return;

    const formattedIndex = String(idx + 1).padStart(padWidth, '0');
    renames.push({
      fileId,
      targetBaseName: `${safeTitle}_chap_${chapterNumber}_${formattedIndex}`,
    });
  });

  return renames;
}

/**
 * Đổi tên các file ảnh truyện đã dịch chuyển/đổi thứ tự trên Google Drive để đồng bộ với MongoDB
 * (tránh trùng số thứ tự khi dùng chức năng "Đồng bộ ảnh từ Drive").
 * Fail-closed: chỉ đổi tên file `image/*` không bị xóa, không phải thư mục/avatar và nằm trong `GOOGLE_DRIVE_FOLDER_ID`.
 */
export async function renameDriveImageFiles(
  items: DriveImageRenameItem[],
  options: {
    concurrency?: number;
    timeoutMs?: number;
    driveInstance?: DirectDriveClient;
    rootFolderId?: string | null;
  } = {}
): Promise<RenameDriveFilesResult> {
  const uniqueMap = new Map<string, DriveImageRenameItem>();
  for (const item of items) {
    if (DRIVE_FILE_ID_PATTERN.test(item.fileId) && item.targetBaseName.trim() && !uniqueMap.has(item.fileId)) {
      uniqueMap.set(item.fileId, { fileId: item.fileId, targetBaseName: item.targetBaseName.trim() });
    }
  }
  const uniqueItems = [...uniqueMap.values()];
  if (uniqueItems.length === 0) {
    return { renamed: [], skipped: [], failed: [] };
  }

  const drive: DirectDriveClient | null = options.driveInstance || (await getDirectDriveService());
  const rootFolderId = options.rootFolderId === undefined ? getDriveRootFolderId() : options.rootFolderId;
  if (!drive || !rootFolderId || typeof drive.files.update !== 'function') {
    return { renamed: [], skipped: uniqueItems.map((i) => i.fileId), failed: [] };
  }

  const timeoutMs = options.timeoutMs ?? 10_000;
  const concurrency = Math.min(Math.max(Math.floor(options.concurrency ?? 4), 1), 8);
  const renamed: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];

  let cursor = 0;
  const worker = async () => {
    while (cursor < uniqueItems.length) {
      const item = uniqueItems[cursor++];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const meta = await getFileMeta(drive, item.fileId, controller.signal);
        if (meta.trashed || !isComicImageMeta(meta)) {
          skipped.push(item.fileId);
          continue;
        }
        if (!(await isInAllowedFolder(drive, rootFolderId, meta, controller.signal))) {
          console.warn(`[DirectDrive] Skipping rename outside allowed folder for ${item.fileId}`);
          skipped.push(item.fileId);
          continue;
        }

        const nextName = resolveRenamedFileName(item.targetBaseName, meta.name, meta.mimeType);
        if (meta.name === nextName) {
          skipped.push(item.fileId);
          continue;
        }

        await drive.files.update!(
          { fileId: item.fileId, requestBody: { name: nextName }, supportsAllDrives: true },
          { signal: controller.signal }
        );
        renamed.push(item.fileId);
      } catch (error: unknown) {
        const driveErr = error as { status?: number; code?: number; message?: string } | null;
        if (driveErr?.status === 404 || driveErr?.code === 404) {
          skipped.push(item.fileId);
        } else {
          console.warn(`[DirectDrive] Failed to rename ${item.fileId}:`, driveErr?.message || error);
          failed.push(item.fileId);
        }
      } finally {
        clearTimeout(timer);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, uniqueItems.length) }, () => worker()));
  return { renamed, skipped, failed };
}
