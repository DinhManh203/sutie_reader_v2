import nodemailer from 'nodemailer';
import { escapeHtml, SITE_INTRO_URL } from '@/lib/passwordReset';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
});
export const sendVerificationEmail = async (email: string, code: string) => {
    try {
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Mã xác thực tài khoản Sutie Reader',
            html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #333; text-align: center;">Xác thực tài khoản Sutie Reader</h2>
          <p style="color: #555; font-size: 16px;">Nhập mã gồm 6 chữ số dưới đây vào cửa sổ xác thực để hoàn tất đăng ký.</p>
          <div style="background-color: #f4f4f4; padding: 15px; text-align: center; border-radius: 5px; margin: 20px 0;">
            <strong style="font-size: 24px; letter-spacing: 5px; color: #000;">${code}</strong>
          </div>
          <p style="color: #777; font-size: 14px;">Mã có hiệu lực 15 phút. Đừng chia sẻ mã với người khác. Nếu bạn không đăng ký, hãy bỏ qua email này.</p>
        </div>
      `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`Email xác thực đã được gửi đến ${email}`);
    } catch (error) {
        console.error('Lỗi khi gửi email xác thực:', error);
        throw new Error('Không thể gửi email xác thực');
    }
};

export const sendPasswordResetEmail = async ({
    email,
    name,
    resetUrl,
    expiresMinutes = 30,
    introUrl = SITE_INTRO_URL,
}: {
    email: string;
    name?: string;
    resetUrl: string;
    expiresMinutes?: number;
    introUrl?: string;
}) => {
    try {
        const displayName = (name || '').trim() || 'bạn';
        const safeName = escapeHtml(displayName);
        const safeResetUrl = escapeHtml(resetUrl);
        const safeIntroUrl = escapeHtml(introUrl);

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Đặt lại mật khẩu tài khoản Sutie Reader',
            text: [
                `Xin chào ${displayName},`,
                '',
                'Quản trị viên đã gửi yêu cầu đặt lại mật khẩu cho tài khoản Sutie Reader của bạn.',
                `Mở liên kết dưới đây để nhập mật khẩu mới (hiệu lực ${expiresMinutes} phút, chỉ dùng một lần):`,
                resetUrl,
                '',
                `Trang chủ giới thiệu Sutie Reader: ${introUrl}`,
                '',
                'Đừng chia sẻ liên kết này với bất kỳ ai. Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.',
            ].join('\n'),
            html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px 24px; border: 1px solid #e5e5e5; border-radius: 12px; background-color: #ffffff; color: #171717;">
          <h2 style="margin: 0 0 12px; font-size: 22px; font-weight: 700; color: #171717; text-align: center;">Đặt lại mật khẩu Sutie Reader</h2>
          <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #404040;">Xin chào <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 20px; font-size: 15px; line-height: 1.6; color: #404040;">
            Quản trị viên đã gửi cho bạn liên kết để thiết lập mật khẩu mới cho tài khoản <strong>Sutie Reader</strong>. Liên kết có hiệu lực trong <strong>${expiresMinutes} phút</strong> và chỉ dùng được một lần.
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${safeResetUrl}" style="display: inline-block; background-color: #171717; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 600; padding: 12px 28px; border-radius: 10px;">
              Đặt lại mật khẩu
            </a>
          </div>
          <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #525252; word-break: break-all;">
            Nếu nút không hoạt động, hãy sao chép và mở liên kết này:<br />
            <a href="${safeResetUrl}" style="color: #171717; text-decoration: underline;">${safeResetUrl}</a>
          </p>
          <div style="margin: 22px 0 0; padding: 14px 16px; background-color: #f5f5f5; border: 1px solid #e5e5e5; border-radius: 10px;">
            <p style="margin: 0 0 6px; font-size: 13px; font-weight: 600; color: #171717;">Ghé thăm Sutie Reader</p>
            <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #525252;">
              Khám phá truyện trực tuyến và lưu lại vị trí đọc của bạn tại:
              <a href="${safeIntroUrl}" style="color: #171717; font-weight: 600; text-decoration: underline;">${safeIntroUrl}</a>
            </p>
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; line-height: 1.6; color: #737373; text-align: center;">
            Đừng chia sẻ liên kết đặt lại mật khẩu này với bất kỳ ai. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.
          </p>
        </div>
      `,
        };
        await transporter.sendMail(mailOptions);
        console.log(`Email đặt lại mật khẩu đã được gửi đến ${email}`);
    } catch (error) {
        console.error('Lỗi khi gửi email đặt lại mật khẩu:', error);
        throw new Error('Không thể gửi email đặt lại mật khẩu');
    }
};
