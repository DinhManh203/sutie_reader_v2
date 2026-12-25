import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Liên hệ – Sutie Reader',
  description: 'Gửi góp ý, báo lỗi khi đọc truyện hoặc yêu cầu hỗ trợ tài khoản trên Sutie Reader.',
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
