import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDirectDriveConfigured,
  fetchDirectDriveImageBuffer,
  deleteDriveImageFiles,
  planChapterImageRenames,
  renameDriveImageFiles,
  type DirectDriveError,
} from './driveDirect';

function hasStatus(err: unknown, status: number): boolean {
  return typeof err === 'object' && err !== null && (err as DirectDriveError).status === status;
}

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const VALID_PNG = Buffer.concat([PNG_HEADER, Buffer.alloc(20, 1)]);
const ROOT = 'ROOT_FOLDER_ID';
const FOLDER = 'application/vnd.google-apps.folder';

type Meta = { mimeType?: string; parents?: string[]; trashed?: boolean };

/** Drive giả lập: lời gọi có `fields` trả metadata, lời gọi `alt: 'media'` trả nội dung */
function makeDrive(media: () => Promise<{ data: unknown }>, metas: Record<string, Meta> = {}) {
  return {
    files: {
      get: async (params: { fileId: string; alt?: 'media'; fields?: string }) => {
        if (params.alt === 'media') return media();
        return { data: metas[params.fileId] ?? { mimeType: 'image/png', parents: [ROOT] } };
      },
    },
  };
}

describe('isDirectDriveConfigured', () => {
  it('kiểm tra đúng trạng thái cấu hình biến môi trường', () => {
    const originalEnv = { ...process.env };
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REFRESH_TOKEN;
    assert.equal(isDirectDriveConfigured(), false);

    process.env.GOOGLE_CLIENT_ID = 'id';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    process.env.GOOGLE_REFRESH_TOKEN = 'refresh';
    assert.equal(isDirectDriveConfigured(), true);

    process.env = originalEnv;
  });
});

describe('fetchDirectDriveImageBuffer', () => {
  it('trả null khi không có drive instance hoặc cấu hình', async () => {
    const originalEnv = { ...process.env };
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GOOGLE_REFRESH_TOKEN;

    const res = await fetchDirectDriveImageBuffer('anyId');
    assert.equal(res, null);

    process.env = originalEnv;
  });

  it('lấy thành công và nhận diện đúng định dạng ảnh từ drive giả lập', async () => {
    const result = await fetchDirectDriveImageBuffer('VALID_FILE', {
      driveInstance: makeDrive(async () => ({ data: VALID_PNG })),
      rootFolderId: ROOT,
    });
    assert.ok(result);
    assert.equal(result.upstreamType, 'image/png');
    assert.equal(result.rawBuffer.length, VALID_PNG.length);
  });

  it('từ chối khi file không phải ảnh hợp lệ (415)', async () => {
    await assert.rejects(
      fetchDirectDriveImageBuffer('SVG_FILE', {
        driveInstance: makeDrive(async () => ({ data: Buffer.from('<svg></svg>') })),
        rootFolderId: ROOT,
      }),
      (err: unknown) => hasStatus(err, 415)
    );
  });

  it('từ chối khi file vượt quá kích thước cho phép (413)', async () => {
    await assert.rejects(
      fetchDirectDriveImageBuffer('BIG_FILE', {
        driveInstance: makeDrive(async () => ({ data: Buffer.concat([PNG_HEADER, Buffer.alloc(100)]) })),
        maxBytes: 50,
        rootFolderId: ROOT,
      }),
      (err: unknown) => hasStatus(err, 413)
    );
  });

  it('báo lỗi 404 khi file không tồn tại trên Drive', async () => {
    const mockDrive = {
      files: {
        get: async () => {
          const err: DirectDriveError = new Error('File not found');
          err.status = 404;
          throw err;
        },
      },
    };

    await assert.rejects(
      fetchDirectDriveImageBuffer('NONEXISTENT_FILE', { driveInstance: mockDrive, rootFolderId: ROOT }),
      (err: unknown) => hasStatus(err, 404)
    );
  });

  it('trả null khi lỗi mạng hoặc lỗi không xác định để route tiếp tục xử lý', async () => {
    const mockDrive = {
      files: {
        get: async () => {
          throw new Error('Connection reset');
        },
      },
    };

    const res = await fetchDirectDriveImageBuffer('ERROR_FILE', { driveInstance: mockDrive, rootFolderId: ROOT });
    assert.equal(res, null);
  });

  it('phạm vi thư mục: ảnh NGOÀI thư mục truyện bị từ chối 403 và không tải nội dung', async () => {
    let mediaCalls = 0;
    const drive = makeDrive(
      async () => {
        mediaCalls++;
        return { data: VALID_PNG };
      },
      { FILE_PRIVATE: { parents: ['PERSONAL_PHOTOS'] }, PERSONAL_PHOTOS: { mimeType: FOLDER, parents: ['MY_DRIVE'] } }
    );
    await assert.rejects(
      fetchDirectDriveImageBuffer('FILE_PRIVATE', { driveInstance: drive, rootFolderId: ROOT }),
      (err: unknown) => hasStatus(err, 403)
    );
    assert.equal(mediaCalls, 0, 'không được tải nội dung file ngoài phạm vi');
  });

  it('phạm vi thư mục: ảnh trong thư mục con (truyện/chương) của thư mục gốc được phép', async () => {
    const drive = makeDrive(async () => ({ data: VALID_PNG }), {
      FILE_NESTED: { parents: ['CHAPTER_DIR'] },
      CHAPTER_DIR: { mimeType: FOLDER, parents: ['POST_DIR'] },
      POST_DIR: { mimeType: FOLDER, parents: [ROOT] },
    });
    const res = await fetchDirectDriveImageBuffer('FILE_NESTED', { driveInstance: drive, rootFolderId: ROOT });
    assert.ok(res);
  });

  it('phạm vi thư mục: file trong thùng rác → 404; chưa cấu hình thư mục gốc → không dùng cứu cánh', async () => {
    const trashed = makeDrive(async () => ({ data: VALID_PNG }), { FILE_TRASH: { parents: [ROOT], trashed: true } });
    await assert.rejects(
      fetchDirectDriveImageBuffer('FILE_TRASH', { driveInstance: trashed, rootFolderId: ROOT }),
      (err: unknown) => hasStatus(err, 404)
    );
    const ok = makeDrive(async () => ({ data: VALID_PNG }));
    assert.equal(await fetchDirectDriveImageBuffer('ANY', { driveInstance: ok, rootFolderId: null }), null);
  });
});

describe('deleteDriveImageFiles', () => {
  it('xóa ảnh hợp lệ trong thư mục gốc, bỏ qua ảnh trùng/404, chặn folder/avatar/file ngoài thư mục', async () => {
    const deleted: string[] = [];
    const metas: Record<string, Meta & { appProperties?: Record<string, string> }> = {
      VALID_IMG_001: { mimeType: 'image/webp', parents: ['CHAP_DIR_01'] },
      CHAP_DIR_01: { mimeType: FOLDER, parents: [ROOT] },
      OUTSIDE_IMG01: { mimeType: 'image/webp', parents: ['OTHER_ROOT'] },
      AVATAR_IMG_01: { mimeType: 'image/png', parents: [ROOT], appProperties: { sutieKind: 'avatar' } },
      DOC_FILE_0001: { mimeType: 'application/pdf', parents: [ROOT] },
      SOME_FOLDER01: { mimeType: FOLDER, parents: [ROOT] },
    };
    const drive = {
      files: {
        get: async (params: { fileId: string }) => {
          if (params.fileId === 'MISSING_IMG01') {
            const err: DirectDriveError = new Error('not found');
            err.status = 404;
            throw err;
          }
          return { data: metas[params.fileId] ?? { mimeType: 'image/png', parents: ['UNKNOWN'] } };
        },
        delete: async (params: { fileId: string }) => {
          deleted.push(params.fileId);
        },
      },
    };

    const res = await deleteDriveImageFiles(
      [
        'VALID_IMG_001',
        'VALID_IMG_001',
        'MISSING_IMG01',
        'OUTSIDE_IMG01',
        'AVATAR_IMG_01',
        'DOC_FILE_0001',
        'SOME_FOLDER01',
        'short',
      ],
      { driveInstance: drive, rootFolderId: ROOT, concurrency: 2 }
    );

    assert.deepEqual(deleted, ['VALID_IMG_001']);
    assert.deepEqual(res.deleted, ['VALID_IMG_001']);
    assert.deepEqual(res.failed, []);
    assert.equal(res.skipped.length, 5);
  });

  it('fail-closed khi thiếu rootFolderId và ghi nhận failed khi Drive lỗi khác 404', async () => {
    const drive = {
      files: {
        get: async (params: { fileId: string }) => ({
          data: { mimeType: 'image/webp', parents: [ROOT], id: params.fileId },
        }),
        delete: async () => {
          const err: DirectDriveError = new Error('rate limited');
          err.status = 429;
          throw err;
        },
      },
    };

    const skippedNoRoot = await deleteDriveImageFiles(['VALID_IMG_002'], { driveInstance: drive, rootFolderId: null });
    assert.deepEqual(skippedNoRoot.deleted, []);
    assert.deepEqual(skippedNoRoot.skipped, ['VALID_IMG_002']);

    const failed = await deleteDriveImageFiles(['VALID_IMG_002'], { driveInstance: drive, rootFolderId: ROOT });
    assert.deepEqual(failed.deleted, []);
    assert.deepEqual(failed.failed, ['VALID_IMG_002']);
  });
});

describe('planChapterImageRenames', () => {
  const img = (n: string) => `/api/image/${n}`;

  it('chèn 1 ảnh mới vào vị trí 31 trong chương 32 trang: chỉ đổi tên ảnh cũ 31 -> 032 và 32 -> 033', () => {
    const oldImages = Array.from({ length: 32 }, (_, i) => img(`OLD_IMAGE_${String(i + 1).padStart(3, '0')}`));
    const nextImages = [
      ...oldImages.slice(0, 30),
      img('NEW_IMAGE_031'),
      oldImages[30],
      oldImages[31],
    ];

    const renames = planChapterImageRenames({
      oldImages,
      nextImages,
      sanitizedTitle: 'anh_hung_cua_toi',
      chapterNumber: 1,
    });

    assert.deepEqual(renames, [
      { fileId: 'OLD_IMAGE_031', targetBaseName: 'anh_hung_cua_toi_chap_1_032' },
      { fileId: 'OLD_IMAGE_032', targetBaseName: 'anh_hung_cua_toi_chap_1_033' },
    ]);
  });

  it('xóa trang 5 -> dịch các trang sau lùi lại; đổi chỗ hoặc đổi số chương đều lập đúng danh sách', () => {
    const oldImages = [img('IMG_000001'), img('IMG_000002'), img('IMG_000003')];
    const deletedRes = planChapterImageRenames({
      oldImages,
      nextImages: [img('IMG_000001'), img('IMG_000003')],
      sanitizedTitle: 'truyen_a',
      chapterNumber: 2,
    });
    assert.deepEqual(deletedRes, [{ fileId: 'IMG_000003', targetBaseName: 'truyen_a_chap_2_002' }]);

    const movedChapterRes = planChapterImageRenames({
      oldImages,
      nextImages: oldImages,
      sanitizedTitle: 'truyen_a',
      chapterNumber: 1,
      chapterNumberChanged: true,
    });
    assert.equal(movedChapterRes.length, 3);
    assert.equal(movedChapterRes[0].targetBaseName, 'truyen_a_chap_1_001');
  });
});

describe('renameDriveImageFiles', () => {
  it('giữ đuôi file, bỏ qua file đã đúng tên/404/trashed/avatar/folder/ngoài thư mục gốc và ghi nhận failed', async () => {
    const updates: Array<{ fileId: string; name: string }> = [];
    const metas: Record<string, Meta & { name?: string; appProperties?: Record<string, string> }> = {
      OLD_IMAGE_031: { name: 'truyen_chap_1_031.webp', mimeType: 'image/webp', parents: [ROOT] },
      OLD_IMAGE_032: { name: 'truyen_chap_1_032.png', mimeType: 'image/png', parents: [ROOT] },
      SAME_NAME_001: { name: 'truyen_chap_1_001.webp', mimeType: 'image/webp', parents: [ROOT] },
      TRASHED_IMG01: { name: 'old.webp', mimeType: 'image/webp', parents: [ROOT], trashed: true },
      OUTSIDE_IMG01: { name: 'old.webp', mimeType: 'image/webp', parents: ['OTHER'] },
      AVATAR_IMG_01: { name: 'av.png', mimeType: 'image/png', parents: [ROOT], appProperties: { sutieKind: 'avatar' } },
      SOME_FOLDER01: { name: 'dir', mimeType: FOLDER, parents: [ROOT] },
      FAIL_RENAME01: { name: 'old.webp', mimeType: 'image/webp', parents: [ROOT] },
    };

    const drive = {
      files: {
        get: async (params: { fileId: string }) => {
          if (params.fileId === 'MISSING_IMG01') {
            const err: DirectDriveError = new Error('not found');
            err.status = 404;
            throw err;
          }
          return { data: metas[params.fileId] };
        },
        update: async (params: { fileId: string; requestBody: { name: string } }) => {
          if (params.fileId === 'FAIL_RENAME01') {
            const err: DirectDriveError = new Error('rate limited');
            err.status = 429;
            throw err;
          }
          updates.push({ fileId: params.fileId, name: params.requestBody.name });
        },
      },
    };

    const res = await renameDriveImageFiles(
      [
        { fileId: 'OLD_IMAGE_031', targetBaseName: 'truyen_chap_1_032' },
        { fileId: 'OLD_IMAGE_031', targetBaseName: 'truyen_chap_1_999' },
        { fileId: 'OLD_IMAGE_032', targetBaseName: 'truyen_chap_1_033' },
        { fileId: 'SAME_NAME_001', targetBaseName: 'truyen_chap_1_001' },
        { fileId: 'MISSING_IMG01', targetBaseName: 'truyen_chap_1_002' },
        { fileId: 'TRASHED_IMG01', targetBaseName: 'truyen_chap_1_003' },
        { fileId: 'OUTSIDE_IMG01', targetBaseName: 'truyen_chap_1_004' },
        { fileId: 'AVATAR_IMG_01', targetBaseName: 'truyen_chap_1_005' },
        { fileId: 'SOME_FOLDER01', targetBaseName: 'truyen_chap_1_006' },
        { fileId: 'FAIL_RENAME01', targetBaseName: 'truyen_chap_1_007' },
        { fileId: 'short', targetBaseName: 'truyen_chap_1_008' },
      ],
      { driveInstance: drive, rootFolderId: ROOT, concurrency: 2 }
    );

    assert.deepEqual(updates, [
      { fileId: 'OLD_IMAGE_031', name: 'truyen_chap_1_032.webp' },
      { fileId: 'OLD_IMAGE_032', name: 'truyen_chap_1_033.png' },
    ]);
    assert.deepEqual(res.renamed, ['OLD_IMAGE_031', 'OLD_IMAGE_032']);
    assert.deepEqual(res.failed, ['FAIL_RENAME01']);
    assert.equal(res.skipped.length, 6);

    const noRoot = await renameDriveImageFiles(
      [{ fileId: 'OLD_IMAGE_031', targetBaseName: 'truyen_chap_1_032' }],
      { driveInstance: drive, rootFolderId: null }
    );
    assert.deepEqual(noRoot.renamed, []);
    assert.deepEqual(noRoot.skipped, ['OLD_IMAGE_031']);
  });
});
