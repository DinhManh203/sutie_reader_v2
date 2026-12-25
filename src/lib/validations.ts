import { z } from 'zod';

const ALLOWED_AVATAR_HOSTS = ['api.dicebear.com', 'lh3.googleusercontent.com'];

/** Avatar dạng URL chỉ được trỏ tới https và tên miền đã biết (không cho URL tùy ý / theo dõi / scheme nguy hiểm). */
export function isAllowedAvatarUrl(value: string): boolean {
  if (value.length > 500) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_AVATAR_HOSTS.includes(host)) return true;

    const workerUrl = (
      process.env.NEXT_PUBLIC_CLOUDFLARE_WORKER_URL ||
      process.env.CLOUDFLARE_WORKER_URL ||
      ''
    ).trim();
    if (workerUrl) {
      try {
        const configuredHost = new URL(workerUrl).hostname.toLowerCase();
        return Boolean(configuredHost) && host === configuredHost;
      } catch {
        return false;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Nhập email hoặc tên đăng nhập.').max(254, 'Email hoặc tên đăng nhập tối đa 254 ký tự.'),
  password: z.string().min(1, 'Nhập mật khẩu.').max(128, 'Mật khẩu tối đa 128 ký tự.'),
  rememberMe: z.boolean().optional(),
  pin: z.string().max(32, 'Mã PIN không hợp lệ').optional(),
});

export const registerSchema = z.object({
  email: z.string().trim().email('Nhập đúng định dạng email.').max(254, 'Email tối đa 254 ký tự.'),
  // bcrypt chỉ xử lý 72 byte đầu của mật khẩu
  password: z.string().min(6, 'Mật khẩu cần ít nhất 6 ký tự.').max(72, 'Mật khẩu tối đa 72 ký tự.'),
  name: z.string().trim().min(1, 'Nhập họ và tên.').max(50, 'Họ và tên tối đa 50 ký tự.'),
  avatar: z
    .string()
    .refine(isAllowedAvatarUrl, 'Ảnh đại diện không hợp lệ')
    .optional()
    .or(z.literal('')),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().regex(/^[a-fA-F0-9]{64}$/, 'Liên kết đặt lại mật khẩu không hợp lệ.'),
  password: z.string().min(6, 'Mật khẩu cần ít nhất 6 ký tự.').max(72, 'Mật khẩu tối đa 72 ký tự.'),
});

export const postSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tên truyện.').max(100, 'Tên truyện tối đa 100 ký tự.'),
  description: z.string().max(300, 'Mô tả tối đa 300 ký tự.').optional().or(z.literal('')),
  tags: z.array(z.string()).optional(),
  author: z.string().optional().or(z.literal('')),
  translator: z.string().max(100, 'Tên dịch giả tối đa 100 ký tự.').optional().or(z.literal('')),
  content: z.string().optional().or(z.literal('')),
  images: z.array(z.string()).optional(),
  chapters: z.array(
    z.object({
      title: z.string().optional().or(z.literal('')),
      chapterNumber: z.number().optional(),
      content: z.string().optional().or(z.literal('')),
      images: z.array(z.string()).optional(),
      translator: z.string().max(100, 'Tên dịch giả chương tối đa 100 ký tự.').optional().or(z.literal('')),
      accessType: z.enum(['inherit', 'restricted', 'public']).optional(),
    })
  ).optional(),
});

export const tagSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên thẻ.').max(30, 'Tên thẻ tối đa 30 ký tự.'),
});

export const updateTagSchema = z.object({
  oldTag: z.string().trim().min(1, 'Chọn thẻ cần đổi tên.'),
  newTag: z.string().trim().min(1, 'Nhập tên thẻ mới.').max(30, 'Tên thẻ tối đa 30 ký tự.'),
}).refine(data => data.oldTag !== data.newTag, {
  message: "Tên thẻ mới phải khác tên hiện tại.",
  path: ["newTag"]
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Nhập họ và tên.').max(100, 'Họ và tên tối đa 100 ký tự.'),
  email: z.string().trim().email('Nhập đúng định dạng email.').max(254, 'Email tối đa 254 ký tự.'),
  message: z.string().trim().min(1, 'Nhập tin nhắn.').max(5000, 'Tin nhắn tối đa 5.000 ký tự.'),
});

const objectIdStringSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'ID không hợp lệ');

export const postShareEntrySchema = z.object({
  email: z.string().trim().toLowerCase().email('Nhập đúng email người đọc.').max(254, 'Email tối đa 254 ký tự.'),
  userId: objectIdStringSchema.optional().nullable().or(z.literal('')),
  role: z.enum(['viewer']).optional(),
  addedAt: z
    .union([
      z.date(),
      z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Thời gian chia sẻ không hợp lệ'),
    ])
    .optional(),
});

const updateChapterSchema = z.object({
  _id: objectIdStringSchema.optional(),
  title: z.string().trim().max(120, 'Tên chương tối đa 120 ký tự.').optional().or(z.literal('')),
  chapterNumber: z.number().finite().int().min(1, 'Số chương phải từ 1 trở lên.').max(10000, 'Số chương tối đa là 10.000.').optional(),
  content: z.string().max(200_000, 'Nội dung chương tối đa 200.000 ký tự.').optional().or(z.literal('')),
  images: z.array(z.string().max(2000, 'Đường dẫn ảnh tối đa 2.000 ký tự.')).max(500, 'Mỗi chương có tối đa 500 ảnh.').optional(),
  translator: z.string().trim().max(100, 'Tên dịch giả chương tối đa 100 ký tự.').optional().or(z.literal('')),
  accessType: z.enum(['inherit', 'restricted', 'public']).optional(),
  sharedWith: z.array(postShareEntrySchema).max(500, 'Danh sách chia sẻ có tối đa 500 mục.').optional(),
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tên truyện.').max(100, 'Tên truyện tối đa 100 ký tự.'),
  description: z.string().trim().max(300, 'Mô tả tối đa 300 ký tự.').optional().or(z.literal('')),
  tags: z.array(z.string().max(50, 'Mỗi thẻ có tối đa 50 ký tự.')).max(50, 'Mỗi truyện có tối đa 50 thẻ.').optional(),
  author: z.string().trim().max(100, 'Tên tác giả tối đa 100 ký tự.').optional().or(z.literal('')),
  translator: z.string().trim().max(100, 'Tên dịch giả tối đa 100 ký tự.').optional().or(z.literal('')),
  content: z.string().max(200_000, 'Nội dung tối đa 200.000 ký tự.').optional().or(z.literal('')),
  images: z.array(z.string().max(2000, 'Đường dẫn ảnh tối đa 2.000 ký tự.')).max(500, 'Danh sách có tối đa 500 ảnh.').optional(),
  accessType: z.enum(['inherit', 'restricted', 'public']).optional(),
  sharedWith: z.array(postShareEntrySchema).max(500, 'Danh sách chia sẻ có tối đa 500 mục.').optional(),
  chapters: z.array(updateChapterSchema).max(500, 'Mỗi truyện có tối đa 500 chương.').optional(),
  hasUploadTask: z.boolean().optional(),
  expectedUpdatedAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Mốc thời gian cập nhật không hợp lệ')
    .optional(),
});
