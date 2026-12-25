'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Lock, User, Loader2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/providers/AuthContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { usePreloader } from '@/providers/PreloaderContext';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

const getPasswordStrength = (pass: string) => {
    let score = 0;
    if (!pass) return 0;
    if (pass.length >= 8) score += 1;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 1;
    if (/\d/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;
    return score;
};

const getErrorMessage = (error: unknown): string =>
    error instanceof Error ? error.message : 'Không thể hoàn tất yêu cầu. Hãy thử lại.';

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;
const TACTILE_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/** Toạ độ (px) đo động cho đầu nhân vật half_head, tính từ mép trên nút Đăng nhập */
interface MascotMetrics {
    hide: number;
    peek: number;
    contact: number;
}

const DEFAULT_MASCOT_METRICS: MascotMetrics = { hide: 90, peek: 62, contact: 54 };

/**
 * Phải khớp keyframes mascot-burst trong globals.css (1.1s): 0–20% lùi xuống, 20–32% lấy đà,
 * 32–44% bật thẳng lên (tuyến tính) => riseStartMs = 352, riseMs = 132.
 */
const MASCOT_BURST = { riseStartMs: 352, riseMs: 132, topImpactMs: 60 };

/**
 * Thời gian giữ hộp thoại để hiệu ứng phá vỡ diễn ra trọn vẹn và nhân vật kịp nói xong câu chúc mừng
 * trước khi đóng / sang bước PIN.
 */
const MASCOT_BURST_HOLD_MS = 2300;

/** Câu nhân vật nói khi người dùng bấm đổi giao diện Sáng / Tối (theo giao diện vừa chuyển sang) */
const THEME_CHATS = {
    dark: [
        'Đã bật giao diện tối.',
        'Ánh sáng dịu hơn rồi.',
        'Nền tối, chữ sáng.',
        'Tối rồi, đọc gì nhỉ?',
        'Đọc thêm một chương nhé?',
        'Góc đọc tối hơn rồi.',
        'Mình thích nền tối!',
        'Chào bạn ở chế độ tối!',
        'Mình vẫn ở đây nhé!',
        'Một chút yên tĩnh nhé?',
    ],
    light: [
        'Đã bật giao diện sáng.',
        'Sáng hơn rồi!',
        'Chào bạn, lại là mình!',
        'Mở rèm đón nắng nhé!',
        'Nền sáng, chữ tối.',
        'Góc đọc sáng hơn rồi.',
        'Mình mở mắt rồi đây!',
        'Đọc truyện thôi nào!',
        'Sáng như bên cửa sổ!',
        'Đổi sang nền sáng rồi.',
    ],
} as const;

/** Chờ hiệu ứng chuyển màu (~260ms) xong mới nói, rồi giữ câu nói trong khoảng này */
const THEME_CHAT = { delayMs: 320, showMs: 3600 };

/** Câu chúc mừng nhân vật nói khi đăng nhập thành công (bật lên phá vỡ ô nhập) */
const SUCCESS_CHATS = [
    'Đã đăng nhập!',
    'Mời bạn vào đọc!',
    'Chào mừng bạn trở lại!',
    'Chúc bạn đọc vui!',
    'Vào thư viện thôi!',
    'Hẹn bạn ở trang truyện!',
    'Bạn đã vào được rồi!',
    'Đi đọc truyện thôi nào!',
    'Chọn truyện nào trước?',
    'Mở trang sách thôi!',
    'Rất vui được gặp lại!',
    'Góc đọc của bạn đây!',
    'Bạn muốn đọc gì trước?',
    'Chúc bạn đọc thật vui!',
    'Đăng nhập xong rồi!',
    'Mừng bạn quay lại!',
    'Mình cùng đọc nhé!',
    'Vào đọc thôi bạn ơi!',
    'Mời bạn chọn truyện!',
    'Bắt đầu đọc thôi!',
] as const;

/** 20 câu khi mật khẩu đúng nhưng tài khoản còn cần mã PIN: nhắc sang bước nhập PIN (tối đa 27 ký tự) */
const SUCCESS_PIN_CHATS = [
    'Tiếp theo là mã PIN.',
    'Bạn nhập mã PIN nhé.',
    'Còn bước nhập mã PIN.',
    'Nhập mã PIN để tiếp tục.',
    'Đến lượt mã PIN rồi.',
    'Chỉ còn bước nhập PIN.',
    'Bạn cần nhập mã PIN.',
    'Mã PIN gồm 6 chữ số.',
    'Mình đợi bạn nhập PIN.',
    'Sẵn sàng nhập mã PIN?',
    'Điền đủ 6 số nhé.',
    'Bạn có mã PIN chưa?',
    'Nhập mã PIN ở ô kế tiếp.',
    'Cần đủ 6 chữ số nhé.',
    'Mình quay đi nhé!',
    'Giờ đến bước nhập PIN.',
    'Nhập PIN để đăng nhập.',
    'Đừng chia sẻ mã PIN nhé.',
    'Kiểm tra kỹ mã PIN nhé.',
    'Mã PIN là bước cuối.',
] as const;

/** Câu chúc mừng gõ nhanh hơn câu thường để kịp đọc trong lúc giữ hộp thoại */
const SUCCESS_CHAT_CHAR_MS = 28;

/** Phải khớp keyframes mascot-bonk (0.8s, va chạm ở 30%) và field-bonked (0.5s) trong globals.css */
const MASCOT_BONK = { impactMs: 240, shakeMs: 520, durationMs: 800 };

/** Thời gian đầu nhân vật trốn hẳn sau nút sau khi cộc đầu, trước khi tự ló lên lại */
const MASCOT_REAPPEAR_DELAY_MS = 600;

/** Hai nửa ô input bị gãy (cắt theo đường nứt zigzag ở giữa) */
const SHATTER_HALVES = [
    {
        side: 'left',
        clipPath: 'polygon(0% 0%, 50% 0%, 48.5% 25%, 50.5% 50%, 48% 75%, 50% 100%, 0% 100%)',
        animation: 'animate-shatter-left',
    },
    {
        side: 'right',
        clipPath: 'polygon(50% 0%, 100% 0%, 100% 100%, 50% 100%, 48% 75%, 50.5% 50%, 48.5% 25%)',
        animation: 'animate-shatter-right',
    },
] as const;

/**
 * Mảnh vỡ của chính ô input (vẽ bằng SVG, cùng chất liệu nền + viền đỏ với 2 nửa gãy).
 * points: đa giác trong hộp 0–20; size: px; dx/up/dy: bắn ngang, vồng lên rồi rơi xuống (px); rot: độ xoay.
 */
const SHATTER_SHARDS = [
    { points: '2,1 19,4 11,19', size: 13, dx: -78, up: -34, dy: 46, rot: -280, dur: 0.75, delay: 0 },
    { points: '1,6 14,1 19,15 6,19', size: 11, dx: 86, up: -30, dy: 52, rot: 310, dur: 0.8, delay: 0.02 },
    { points: '3,2 18,8 8,18', size: 9, dx: -42, up: -48, dy: 30, rot: -200, dur: 0.7, delay: 0.04 },
    { points: '2,10 10,1 19,12 9,19', size: 8, dx: 50, up: -52, dy: 26, rot: 230, dur: 0.72, delay: 0.03 },
    { points: '1,1 19,7 4,17', size: 7, dx: -104, up: -14, dy: 60, rot: -340, dur: 0.85, delay: 0.05 },
    { points: '4,1 19,10 1,19', size: 6, dx: 112, up: -18, dy: 64, rot: 360, dur: 0.88, delay: 0.06 },
] as const;

/**
 * Hiệu ứng "gãy đôi" (Broken/Cracked in half) cho input khi đầu nhân vật half_head xuyên phá lúc đăng nhập đúng
 */
function BrokenInputWrapper({
    isBroken,
    className,
    children,
    ref,
}: {
    isBroken: boolean;
    className?: string;
    children: React.ReactNode;
    ref?: React.Ref<HTMLDivElement>;
}) {
    return (
        <div ref={ref} className={cn("relative isolate", isBroken && "animate-snap-break", className)}>
            {/* Ô input thật: ẩn ngay khi bị phá (vẫn giữ chỗ để bố cục không xô lệch), hiện lại khi tự chữa lành */}
            <div className={cn("relative transition-opacity", isBroken ? "opacity-0 duration-75" : "opacity-100 duration-300")}>
                {children}
            </div>
            {isBroken && (
                <div aria-hidden className="absolute inset-0 pointer-events-none">
                    {/* Hai nửa ô input bị đánh gãy: giật mạnh sang hai bên rồi văng xuống và biến mất */}
                    {SHATTER_HALVES.map((half) => (
                        <div
                            key={half.side}
                            className={cn("absolute inset-0 z-10", half.animation)}
                            style={{ clipPath: half.clipPath }}
                        >
                            <div className="w-full h-full rounded-md border-2 border-red-500/80 dark:border-red-500/90 bg-white/80 dark:bg-red-950/30 shadow-[0_6px_16px_rgba(239,68,68,0.35)]" />
                        </div>
                    ))}

                    {/* Mảnh vỡ của ô input bắn ra từ vết nứt, vồng lên rồi rơi xuống, xoay tròn */}
                    {SHATTER_SHARDS.map((shard) => (
                        <svg
                            key={shard.points + shard.dx}
                            viewBox="0 0 20 20"
                            width={shard.size}
                            height={shard.size}
                            className="absolute left-1/2 top-1/2 z-30 overflow-visible animate-shard-fly"
                            style={{
                                '--shard-dx': `${shard.dx}px`,
                                '--shard-up': `${shard.up}px`,
                                '--shard-dy': `${shard.dy}px`,
                                '--shard-rot': `${shard.rot}deg`,
                                animationDuration: `${shard.dur}s`,
                                animationDelay: `${shard.delay}s`,
                            } as React.CSSProperties}
                        >
                            <polygon
                                points={shard.points}
                                strokeWidth="2"
                                strokeLinejoin="round"
                                className="fill-white dark:fill-red-950 stroke-red-500"
                            />
                        </svg>
                    ))}
                </div>
            )}
        </div>
    );
}

/**
 * Tia nhấn mạnh hình tam giác cho mỗi bên: đỉnh nhọn hướng vào điểm va chạm, đáy rộng toả ra ngoài.
 * angle: hướng tia (độ, trục y hướng xuống: 180 = trái, 270 = lên, 360 = phải); from/to: khoảng cách
 * từ điểm va chạm; width: nửa bề rộng đáy. Hai bên cố ý khác nhau (3 tia / 2 tia) như nét vẽ tay.
 */
const IMPACT_RAYS = {
    left: [
        { angle: 194, from: 6, to: 28, width: 6 },
        { angle: 229, from: 7, to: 37, width: 8.5 },
        { angle: 263, from: 9, to: 25, width: 4.5 },
    ],
    right: [
        { angle: 288, from: 8, to: 30, width: 6.5 },
        { angle: 329, from: 6, to: 33, width: 7.5 },
    ],
} as const;

/**
 * Hiệu ứng "CỘC!" khi đầu nhân vật đập vào ô Mật khẩu: chùm tia vàng nhạt viền cam bung ra từ
 * điểm va chạm. Điểm va chạm là góc dưới phía trong của SVG (bên trái: góc dưới-phải, bên phải: góc dưới-trái).
 */
function ImpactBurst({ side, className }: { side: 'left' | 'right'; className?: string }) {
    const size = 40;
    const focus = { x: side === 'left' ? size : 0, y: size };
    const rays = IMPACT_RAYS[side].map(({ angle, from, to, width }) => {
        const rad = (angle * Math.PI) / 180;
        const dir = { x: Math.cos(rad), y: Math.sin(rad) };
        const perp = { x: -dir.y, y: dir.x };
        const tip = { x: focus.x + dir.x * from, y: focus.y + dir.y * from };
        const base = { x: focus.x + dir.x * to, y: focus.y + dir.y * to };
        const tipHalf = width * 0.18;
        return [
            [tip.x + perp.x * tipHalf, tip.y + perp.y * tipHalf],
            [base.x + perp.x * width, base.y + perp.y * width],
            [base.x - perp.x * width, base.y - perp.y * width],
            [tip.x - perp.x * tipHalf, tip.y - perp.y * tipHalf],
        ]
            .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ');
    });

    return (
        <svg
            aria-hidden
            viewBox={`0 0 ${size} ${size}`}
            className={cn(
                "w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] overflow-visible animate-impact-pop",
                side === 'left' ? "origin-bottom-right" : "origin-bottom-left [animation-delay:45ms]",
                className
            )}
        >
            {rays.map((points) => (
                <polygon
                    key={points}
                    points={points}
                    fill="#FCE38A"
                    stroke="#F5A524"
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                />
            ))}
        </svg>
    );
}

/** 70 câu nhân vật nói ngẫu nhiên khi người dùng đang nhập Email (tối đa 27 ký tự để vừa bong bóng trên điện thoại) */
const EMAIL_CHATS = [
    'Bạn dùng email nào?',
    'Nhập email đăng nhập nhé.',
    'Mình chờ bạn ở đây.',
    'Kiểm tra cách viết nhé.',
    'Email có dấu @ nhé.',
    'Mình đang chọn truyện.',
    'Hôm nay đọc truyện gì đây?',
    'Bạn cứ thong thả.',
    'Dùng email đã đăng ký nhé.',
    'Đọc tiếp truyện cũ nhé?',
    'Mình đợi bạn vào đọc.',
    'Tiếp theo là mật khẩu.',
    'Bạn thích truyện dài?',
    'Bạn chờ bộ truyện nào?',
    'Đuôi email đã đúng chưa?',
    'Thư viện ở ngay đây.',
    'Nhập đúng tài khoản nhé.',
    'Rất vui khi gặp bạn!',
    'Cứ nhập từ từ nhé.',
    'Còn ô mật khẩu nữa nhé.',
    'Bạn đã nhập đủ chưa?',
    'Nhớ kiểm tra địa chỉ.',
    'Mình giữ chỗ cho bạn.',
    'Đăng ký bằng Gmail nhé.',
    'Kiểm tra đuôi email nhé.',
    'Bạn thích thể loại nào?',
    'Nhớ cả phần sau dấu @.',
    'Chọn đúng email nhé.',
    'Bạn có thể sửa lại nhé.',
    'Mình sẵn sàng rồi!',
    'Bạn đọc truyện gì hôm nay?',
    'Bạn đang đọc bộ nào?',
    'Bạn thích chương nào?',
    'Từ từ thôi, không vội.',
    'Bạn cần mình đợi chút à?',
    'Mình ngồi đây nhé.',
    'Nhớ kiểm tra dấu chấm.',
    'Bạn dùng đúng email chứ?',
    'Điền xong, chọn Đăng nhập.',
    'Mình trông thư viện nhé.',
    'Bạn muốn đọc tiếp chứ?',
    'Dấu @ nằm giữa địa chỉ.',
    'Đọc cùng mình nhé?',
    'Giữ riêng thông tin nhé.',
    'Bạn cứ nhập tiếp nhé.',
    'Mình ngồi nghe mưa.',
    'Bạn định tìm truyện gì?',
    'Đọc một chương nhé?',
    'Nhân vật bạn thích là ai?',
    'Mình ở đây cùng bạn.',
    'Mới đến lần đầu à?',
    'Nhập email của bạn nhé.',
    'Bạn thích tác giả nào?',
    'Đăng nhập xong đọc gì đây?',
    'Mình cổ vũ bạn!',
    'Bạn cứ nhập, mình chờ.',
    'Kiểm tra lại email nhé.',
    'Bạn hay đọc lúc nào?',
    'Nghỉ một chút cũng được.',
    'Bạn có bộ truyện tủ nào?',
    'Tìm tác giả yêu thích nhé?',
    'Bạn thường đọc cùng ai?',
    'Mừng bạn ghé thư viện!',
    'Kiểm tra từng ký tự nhé.',
    'Đúng tên đăng nhập chứ?',
    'Có gõ thừa ký tự nào không?',
    'Xem lại phần trước dấu @.',
    'Mình canh cửa thư viện.',
    'Bạn đọc nhanh hay chậm?',
    'Sau email là mật khẩu.',
] as const;

/** 70 câu nhân vật nói ngẫu nhiên khi người dùng đang nhập Mật khẩu (nhân vật đang trốn; tối đa 31 ký tự để không đè "Quên mật khẩu?") */
const PASSWORD_CHATS = [
    'Mình quay đi đây!',
    'Mình nhắm mắt rồi.',
    'Bạn cứ nhập mật khẩu nhé.',
    'Mình trốn sau nút nhé.',
    'Mật khẩu là bí mật nhé.',
    'Mình che mắt đây.',
    'Hai chân che kín mắt rồi!',
    'Nhập mật khẩu của bạn.',
    'Kiểm tra chữ hoa nhé.',
    'Suỵt… mình đang trốn.',
    'Mình đếm đến mười nhé.',
    'Để ý người bên cạnh nhé.',
    'Gõ xong gọi mình nhé.',
    'Mình chợp mắt một lát.',
    'Dùng mật khẩu đã đặt nhé.',
    'Bạn còn nhớ mật khẩu chứ?',
    'Sau nút này ấm thật!',
    'Cứ nhập thật chậm nhé.',
    'Gõ xong, chọn Đăng nhập.',
    'Mình không nhìn đâu.',
    'Mình quay mặt đi rồi.',
    'Hai tai vẫn ở đây!',
    'Mình đang đếm cừu.',
    'Bạn cứ tự nhiên nhé.',
    'Nhập đúng từng ký tự nhé.',
    'Nhớ cả ký tự đặc biệt.',
    'Đừng chia sẻ mật khẩu.',
    'Cần xem lại? Chọn hình mắt.',
    'Mình ngồi quay lưng nhé.',
    'Giữ kín mật khẩu nhé.',
    'Mình ngủ một giấc nhé.',
    'Mình canh cửa đây!',
    'Đã đến ô mật khẩu.',
    'Để ý dấu cách nhé.',
    'Mật khẩu có chữ hoa chứ?',
    'Mình vẫn đang nhắm mắt.',
    'Mèo che mắt bằng hai chân.',
    'Một, hai, ba chú cừu…',
    'Xong chưa bạn ơi?',
    'Chỉ bạn biết mật khẩu nhé.',
    'Không gửi mật khẩu nhé.',
    'Mình chờ ở phía sau.',
    'Gõ chậm một chút nhé.',
    'Nhớ kiểm tra Caps Lock.',
    'Mình nấp dưới nút đây.',
    'Chưa ló đầu ra đâu!',
    'Mắt mình nhắm tịt rồi.',
    'Bạn cứ nhập như thường.',
    'Quên rồi? Có mục hỗ trợ.',
    'Mình khe khẽ hát nhé.',
    'Meo… mình đang đợi.',
    'Mình ra ngoài chờ nhé.',
    'Xong mình lại ra nhé.',
    'Bạn cứ bình tĩnh nhập.',
    'Nhớ đúng chữ thường nhé.',
    'Bạn có thể xem lại.',
    'Dùng máy riêng nhé.',
    'Còn một ô này thôi.',
    'Mình đang chờ bạn.',
    'Mình đi tìm cuộn len.',
    'Không nhìn đâu, thật đấy!',
    'Mình úp mặt vào tường.',
    'Cứ nhập khi sẵn sàng.',
    'Mình đếm tiếp nhé.',
    'Kiểm tra bàn phím nhé.',
    'Nhập xong, chọn Đăng nhập.',
    'Mật khẩu chỉ dành cho bạn.',
    'Mình đang nhìn chỗ khác.',
    'Nhập mật khẩu đăng nhập.',
    'Hẹn gặp lại sau ô này!',
] as const;

/**
 * Gợi ý khi đăng nhập sai nhiều lần. API cố ý trả cùng một lỗi 401 cho "sai mật khẩu" và "không có tài khoản"
 * (chống dò tài khoản - SECURITY_RULES), nên nhân vật gợi ý luân phiên cả hai hướng và làm nhấp nháy link tương ứng.
 */
const HINT_CHATS = {
    forgot: [
        'Bạn quên mật khẩu à?',
        'Chọn “Quên mật khẩu?” nhé.',
        'Cần hỗ trợ mật khẩu?',
        'Kiểm tra Caps Lock nhé.',
        'Bạn có thể liên hệ hỗ trợ.',
    ],
    register: [
        'Bạn đã có tài khoản chưa?',
        'Chưa có tài khoản?',
        'Bạn có thể chọn Đăng ký.',
        'Đã dùng email này chưa?',
        'Đăng ký nếu bạn mới đến.',
    ],
    /** Sai lần đầu (401): nhân vật than vừa cộc đầu vì nhập sai */
    wrong: [
        'Mình thử lại nhé?',
        'Kiểm tra hai ô nhé.',
        'Thông tin chưa khớp.',
        'Bạn xem lại một chút nhé.',
        'Chưa đăng nhập được rồi.',
        'Xem lại email và mật khẩu.',
        'Bình tĩnh, kiểm tra lại nhé.',
        'Cửa vẫn đang đóng.',
        'Có ký tự nào gõ nhầm?',
        'Xem lại trước khi thử nhé.',
        'Bạn cứ thong thả kiểm tra.',
        'Kiểm tra lại giúp mình nhé.',
        'Mình vẫn ở đây.',
        'Mình chưa mở được cửa.',
        'Có bật Caps Lock không?',
        'Đúng tài khoản chưa nhỉ?',
        'Mình đợi bạn kiểm tra.',
        'Nhớ kiểm tra chữ hoa.',
        'Xem lại từng ký tự nhé.',
        'Lần này chưa khớp rồi.',
    ],
    /** Bấm Đăng nhập khi còn để trống ô */
    empty: [
        'Còn ô chưa điền nhé.',
        'Kiểm tra ô còn trống.',
        'Đã có email và mật khẩu?',
        'Bạn nhập đủ hai ô chưa?',
        'Điền nốt ô còn trống nhé.',
        'Cần đủ hai thông tin.',
        'Nhập đủ hai ô nhé.',
        'Bạn xem lại ô trống nhé.',
    ],
    /** Bị khoá tạm vì sai quá nhiều (429): chỉ gợi ý chờ hoặc lấy lại mật khẩu */
    locked: [
        'Tạm khóa đăng nhập.',
        'Cần hỗ trợ mật khẩu không?',
        'Hãy đợi rồi thử lại nhé.',
    ],
} as const;

/** Từ lần sai thứ mấy (liên tiếp) thì nhân vật chuyển từ than "sai rồi" sang gợi ý Quên mật khẩu / Đăng ký */
const HINT_AFTER_FAILS = 2;

/** Đang nhập lâu thì cứ mỗi khoảng này nhân vật đổi sang câu khác */
const CHAT_ROTATE_MS = 4500;

/** Bốc ngẫu nhiên một câu khác câu vừa nói */
const pickChat = (count: number, previous: number) => {
    const next = Math.floor(Math.random() * (count - 1));
    return next >= previous ? next + 1 : next;
};

/** Bốc ngẫu nhiên một câu bất kỳ trong danh sách */
const pickAnyChat = (count: number) => Math.floor(Math.random() * count);

/**
 * 100 câu chào khi vừa mở trang đăng nhập, kèm giới thiệu hôm nay. Chỗ trống được điền theo giờ máy người dùng:
 * {thu} / {Thu} = thứ trong tuần (viết thường / viết hoa đầu câu), {ngay} = dd/mm, {buoi} = sáng / trưa / chiều / tối.
 * Trường hợp dài nhất ("Chủ nhật", "chiều") vẫn ≤ 32 ký tự để vừa bong bóng.
 */
const GREETING_CHATS = [
    'Chào bạn! Hôm nay là {thu}.',
    'Hôm nay là {thu}, {ngay}.',
    'Chào buổi {buoi}!',
    'Hôm nay {ngay}, đọc gì đây?',
    '{Thu} vui vẻ nhé!',
    'Chào bạn ngày {ngay}!',
    'Chào buổi {buoi} {thu}!',
    'Bạn đọc gì vào {thu}?',
    '{Thu} rồi, đọc truyện thôi!',
    'Chúc bạn vui ngày {ngay}!',
    'Buổi {buoi} {thu} thế nào?',
    'Chúc bạn một {thu} an lành.',
    'Chào ngày {thu}, {ngay}!',
    'Bạn ghé đọc vào {thu} à?',
    'Ngày {ngay} vui vẻ nhé!',
    'Buổi {buoi} tốt lành!',
    '{Thu} này đọc gì nhỉ?',
    'Xin chào ngày {ngay}!',
    'Chúc bạn một {thu} vui vẻ!',
    '{Thu} rồi, chào bạn!',
    'Đã đến ngày {ngay} rồi!',
    'Chúc bạn {thu} nhiều niềm vui!',
    'Buổi {buoi} này đọc gì?',
    'Hôm nay {thu}, đọc nhé?',
    '{Thu} ngày {ngay} rồi!',
    'Chào bạn, {thu} vui vẻ!',
    'Đọc gì ngày {ngay} nhỉ?',
    '{Thu} này bạn đọc gì?',
    'Chào buổi {buoi} nhé!',
    '{Thu} gặp bạn, vui quá!',
    'Ngày {ngay}, đọc tiếp nhé?',
    '{Thu} an lành nhé!',
    'Hôm nay {thu}, bạn khỏe chứ?',
    'Chào bạn! Hôm nay là {ngay}.',
    'Đọc gì buổi {buoi} {thu}?',
    '{Thu} rồi, gặp lại bạn!',
    'Bạn chọn gì ngày {ngay}?',
    'Buổi {buoi} vui vẻ nhé!',
    'Nghỉ một chút vào {thu} nhé?',
    'Cùng đọc vào {thu} nhé!',
    'Chúc ngày {ngay} may mắn!',
    '{Thu} rồi, thư giãn nhé!',
    'Buổi {buoi} này thế nào?',
    'Ngày {ngay} của bạn thế nào?',
    'Hôm nay {thu}, bạn đọc gì?',
    'Chào bạn! Lại một {thu} mới.',
    'Mừng bạn ghé ngày {ngay}!',
    '{Thu} đọc một chương nhé?',
    'Buổi {buoi} đọc cùng mình nhé!',
    'Gặp lại rồi! {Thu}, {ngay}.',
    '{Thu} này bạn rảnh chứ?',
    'Ngày {ngay}, mình cùng đọc!',
    '{Thu} vui vẻ, đọc tiếp nhé!',
    'Xin chào buổi {buoi}!',
    'Bạn ghé chơi ngày {ngay} à?',
    'Chúc bạn {thu} suôn sẻ!',
    '{Thu} tới rồi, vào đọc nhé!',
    'Ngày {ngay}, bạn khỏe chứ?',
    'Chào bạn buổi {buoi}!',
    'Hôm nay {thu}, đọc mấy chương?',
    'Ngày {ngay} đọc truyện nhé!',
    'Buổi {buoi} rồi, đọc thôi!',
    '{Thu} này có gì vui?',
    'Chào ngày {ngay}!',
    'Chúc bạn một {thu} vui!',
    'Ngày {ngay} thật vui nhé!',
    'Buổi {buoi} {thu}, đọc nhé?',
    '{Thu} thảnh thơi nhé!',
    'Hôm nay là ngày {ngay}.',
    '{Thu} rồi, bạn khỏe không?',
    'Chào buổi {buoi}, bạn ơi!',
    '{Thu}, {ngay}. Bắt đầu nhé!',
    'Mình đọc gì vào {thu}?',
    'Ngày {ngay}, mình ở đây!',
    'Chúc bạn buổi {buoi} vui vẻ!',
    '{Thu} này đọc tiếp nhé?',
    'Ngày {ngay}, chọn truyện nhé?',
    'Thư giãn một chút vào {thu}?',
    'Buổi {buoi} này đọc tiếp chứ?',
    '{Thu} ngày {ngay}, chào bạn!',
    'Bạn chọn truyện gì cho {thu}?',
    'Bạn đọc gì ngày {ngay}?',
    'Buổi {buoi} an lành nhé!',
    '{Thu} đọc cùng mình nhé!',
    'Hôm nay {ngay} rồi!',
    'Ngày {ngay} bình an nhé!',
    '{Thu} tìm truyện mới nhé?',
    'Mừng buổi {buoi} {thu}!',
    'Gặp bạn vào {thu}, vui quá!',
    'Mới đó mà đã {ngay} rồi!',
    '{Thu} rồi, bạn rảnh chứ?',
    'Buổi {buoi} này bạn khỏe chứ?',
    'Ngày {ngay}, bạn đọc gì?',
    'Chúc bạn {thu} thật vui!',
    'Ngày {ngay}, đọc cùng mình?',
    '{Thu} đến rồi, đọc thôi!',
    'Chào buổi {buoi}, mời bạn!',
    'Hôm nay {thu}, ngày {ngay}.',
    '{Thu} này đọc thỏa thích nhé!',
    'Ngày {ngay} ghé chơi nhé!',
] as const;

/** Câu chào hiện sau khi hộp thoại mở và màn hình chờ đã tắt, giữ trong khoảng này */
const GREETING_CHAT = { delayMs: 900, showMs: 5500 };

const WEEKDAYS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'] as const;

/** Điền thứ / ngày / buổi của hôm nay vào một câu chào ngẫu nhiên */
const buildGreeting = (now: Date) => {
    const weekday = WEEKDAYS[now.getDay()];
    const date = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const hour = now.getHours();
    const session = hour >= 4 && hour < 11 ? 'sáng' : hour < 13 && hour >= 11 ? 'trưa' : hour >= 13 && hour < 18 ? 'chiều' : 'tối';
    return GREETING_CHATS[pickAnyChat(GREETING_CHATS.length)]
        .replace('{Thu}', weekday.charAt(0).toUpperCase() + weekday.slice(1))
        .replace('{thu}', weekday)
        .replace('{ngay}', date)
        .replace('{buoi}', session);
};

/**
 * Câu thoại ngẫu nhiên cho một ô nhập: reroll() bốc câu mới (gọi khi người dùng bấm vào ô),
 * và trong lúc active thì tự đổi câu sau mỗi CHAT_ROTATE_MS.
 */
function useRotatingChat(lines: readonly string[], active: boolean) {
    const [index, setIndex] = useState(0);
    const reroll = () => setIndex((current) => pickChat(lines.length, current));

    useEffect(() => {
        if (!active) return;
        const timer = setInterval(() => setIndex((current) => pickChat(lines.length, current)), CHAT_ROTATE_MS);
        return () => clearInterval(timer);
    }, [active, lines.length]);

    return { index, text: lines[index % lines.length], reroll };
}

/** Tốc độ gõ chữ trong bong bóng thoại (ms/ký tự) và độ trễ trước ký tự đầu (chờ bong bóng bật ra) */
const TYPEWRITER = { charMs: 38, startDelayMs: 140 };

/**
 * Chữ hiện dần như đang gõ, kèm con trỏ nhấp nháy. Giữ sẵn bề rộng của cả câu (bản vô hình) để bong bóng
 * không giãn ra trong lúc gõ. Mỗi lần bong bóng được dựng lại thì gõ lại từ đầu.
 * prefers-reduced-motion: hiện đủ câu ngay.
 */
function TypewriterText({ text, charMs = TYPEWRITER.charMs }: { text: string; charMs?: number }) {
    const chars = Array.from(text);
    const [count, setCount] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? chars.length : 0
    );
    const isDone = count >= chars.length;

    useEffect(() => {
        if (isDone) return;
        const timer = setTimeout(
            () => setCount((current) => current + 1),
            count === 0 ? TYPEWRITER.startDelayMs : charMs
        );
        return () => clearTimeout(timer);
    }, [count, isDone, charMs]);

    return (
        <span className="relative inline-block">
            <span className="invisible">{text}</span>
            <span className="absolute inset-0">
                {chars.slice(0, count).join('')}
                <span className={cn("mascot-caret", isDone && "mascot-caret-done")} />
            </span>
        </span>
    );
}

/**
 * Bong bóng thoại của nhân vật (kiểu truyện tranh: nền trắng, viền đen, bóng đổ cứng), đuôi chỉ về nhân vật.
 * Bong bóng chỉ được dựng khi cần hiện: bật nảy ra rồi gõ chữ.
 * anchor:
 *  - 'head': mọc sang phải từ đỉnh đầu (câu ngắn, vd "Hey!").
 *  - 'head-right': canh mép phải khung, ngay trên góc phải đầu đang ló (không che mặt nhân vật).
 *  - 'paws': căn giữa đúng trục đôi tay (điện thoại: canh trái), đuôi chỉ xuống bàn tay trái (lúc đầu đang trốn).
 *    Cần khối cha là container (@container) vì đuôi được đặt theo đơn vị cqw.
 */
function MascotBubble({
    text,
    charMs,
    anchor = 'head',
    className,
    style,
}: {
    text: string;
    /** Tốc độ gõ (ms/ký tự), mặc định TYPEWRITER.charMs */
    charMs?: number;
    anchor?: 'head' | 'head-right' | 'paws';
    className?: string;
    style?: React.CSSProperties;
}) {
    return (
        <div
            role="status"
            className={cn(
                "mascot-bubble absolute z-30 pointer-events-none select-none",
                "rounded-2xl border-2 border-neutral-900 bg-white px-3 py-1 font-extrabold text-neutral-900 shadow-[2px_3px_0_rgba(0,0,0,0.85)]",
                anchor === 'head' && "left-1/2",
                anchor === 'head-right' && "mascot-bubble-head-right right-0",
                // Điện thoại: canh trái để không đè "Quên mật khẩu?"; từ sm: căn giữa đúng trục đôi tay
                // Điện thoại: bề rộng tối thiểu phủ qua bàn tay trái để câu ngắn vẫn chứa trọn đuôi
                anchor === 'paws' &&
                    "mascot-bubble-paws left-0 min-w-[calc(50cqw-4px)] text-center sm:left-1/2 sm:min-w-0 sm:-translate-x-1/2",
                className
            )}
            style={style}
        >
            <TypewriterText text={text} charMs={charMs} />
            {/* Đuôi bong bóng: miếng nền trắng phủ lên đoạn viền đáy để đuôi liền với bong bóng (không có gạch ngang) */}
            <svg
                aria-hidden
                className={cn(
                    "absolute -bottom-[11px] w-[14px] h-[12px] overflow-visible",
                    // Điện thoại (bong bóng canh trái): 50cqw = tâm khối nút. Từ sm (bong bóng căn giữa): 50% = tâm bong bóng = tâm khối nút
                    anchor === 'paws' ? "left-[calc(50cqw-31px)] sm:left-[calc(50%-36px)]" : "left-[10px]"
                )}
                viewBox="0 0 14 12"
            >
                <path d="M1.2 -2.2 H12.8 V0.4 L3 11 L1.2 0.4 Z" className="fill-white" />
                <path d="M1 0 L3 11 L13 0" fill="none" className="stroke-neutral-900" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
        </div>
    );
}

interface AuthUser {
    id: string;
    email: string;
    name: string;
    avatar?: string;
    role: 'guest' | 'user' | 'admin';
}

interface AuthResponse {
    error?: string;
    message?: string;
    user?: AuthUser;
    requireVerification?: boolean;
    requirePin?: boolean;
    email?: string;
}

type ApiError = Error & {
    status?: number;
};

interface AuthDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialMode?: 'login' | 'register' | 'forgot-password' | 'verify' | 'pin';
    showCloseButton?: boolean;
}

interface OtpPinSlotsProps {
    value: string;
    onChange: (next: string) => void;
    onComplete: (code: string) => void;
    idPrefix: string;
    label: string;
    numericInputMode?: boolean;
    disabled?: boolean;
}

function OtpPinSlots({
    value,
    onChange,
    onComplete,
    idPrefix,
    label,
    numericInputMode = false,
    disabled = false,
}: OtpPinSlotsProps) {
    const slots = Array.from({ length: 6 }, (_, i) => {
        const ch = value[i];
        return ch && /\d/.test(ch) ? ch : ' ';
    });

    const commitSlots = (nextSlots: string[]) => {
        const trimmed = nextSlots.join('').replace(/\s+$/, '');
        onChange(trimmed);
        if (nextSlots.every((ch) => /\d/.test(ch))) {
            const fullCode = nextSlots.join('');
            setTimeout(() => {
                onComplete(fullCode);
            }, 50);
        }
    };

    return (
        <div className="flex flex-col gap-3 items-center w-full">
            <span className="text-sm text-neutral-500 font-medium">{label}</span>
            <div className="flex gap-2 sm:gap-3 justify-center w-full">
                {slots.map((slotChar, index) => (
                    <input
                        key={index}
                        id={`${idPrefix}-${index}`}
                        type="text"
                        inputMode={numericInputMode ? 'numeric' : undefined}
                        pattern={numericInputMode ? '[0-9]*' : undefined}
                        maxLength={1}
                        autoComplete="one-time-code"
                        disabled={disabled}
                        value={slotChar === ' ' ? '' : slotChar}
                        aria-label={`${label} - chữ số ${index + 1}`}
                        onChange={(e) => {
                            const raw = e.target.value;
                            const digits = raw.replace(/\D/g, '');
                            if (raw && !digits) return;
                            if (digits.length > 1) {
                                const pasted = digits.slice(0, 6);
                                const nextSlots = Array.from({ length: 6 }, (_, i) => pasted[i] || ' ');
                                commitSlots(nextSlots);
                                const nextFocus = Math.min(pasted.length, 5);
                                document.getElementById(`${idPrefix}-${nextFocus}`)?.focus();
                                return;
                            }
                            const nextSlots = [...slots];
                            nextSlots[index] = digits || ' ';
                            commitSlots(nextSlots);
                            if (digits && index < 5) {
                                document.getElementById(`${idPrefix}-${index + 1}`)?.focus();
                            }
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Backspace' && slots[index] === ' ' && index > 0) {
                                document.getElementById(`${idPrefix}-${index - 1}`)?.focus();
                            }
                        }}
                        onPaste={(e) => {
                            e.preventDefault();
                            const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                            if (pastedData) {
                                const nextSlots = Array.from({ length: 6 }, (_, i) => pastedData[i] || ' ');
                                commitSlots(nextSlots);
                                const nextFocusIndex = Math.min(pastedData.length, 5);
                                document.getElementById(`${idPrefix}-${nextFocusIndex}`)?.focus();
                            }
                        }}
                        className="w-10 h-12 sm:w-12 sm:h-14 text-center text-xl font-bold bg-white dark:bg-secondary border-2 border-border/50 rounded-[8px] focus:outline-none focus:border-primary dark:focus:border-primary transition-colors shadow-sm text-foreground"
                        required={index === 0}
                    />
                ))}
            </div>
        </div>
    );
}

export function AuthDialog({ open, onOpenChange, initialMode = 'login', showCloseButton = true }: AuthDialogProps) {
    const router = useRouter();
    const [mode, setMode] = useState<'login' | 'register' | 'forgot-password' | 'verify' | 'pin'>(initialMode);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [name, setName] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [pin, setPin] = useState('');
    const rememberMe = true;
    const [pawsActive, setPawsActive] = useState(false);
    const [brokenFields, setBrokenFields] = useState({ email: false, password: false });
    const [mascotAction, setMascotAction] = useState<'bonk' | 'burst' | null>(null);
    // Sau khi cộc đầu: thụt xuống biến mất rồi tự ló lên lại (không cần rê chuột) cho tới lần tương tác sau
    const [mascotPeek, setMascotPeek] = useState(false);
    // Đang gõ ô Email: nhân vật ló lên xem cùng đôi tay bám mép nút
    const [isEmailFocused, setIsEmailFocused] = useState(false);
    // Đang gõ ô Mật khẩu: nhân vật trốn hẳn xuống (chỉ còn đôi tay) để không "nhìn trộm" mật khẩu
    const [isPasswordFocused, setIsPasswordFocused] = useState(false);
    // Số lần đăng nhập sai liên tiếp (401) và cờ bị khoá tạm (429) => nhân vật gợi ý Quên mật khẩu / Đăng ký
    const [loginFailCount, setLoginFailCount] = useState(0);
    const [isLoginLocked, setIsLoginLocked] = useState(false);
    // Câu chào kèm giới thiệu hôm nay khi vừa mở trang đăng nhập (null = không nói)
    const [greetingChat, setGreetingChat] = useState<string | null>(null);
    const { isPreloading } = usePreloader();
    // Câu nhân vật nói khi vừa đổi giao diện Sáng / Tối (null = không nói)
    const [themeChat, setThemeChat] = useState<string | null>(null);
    const themeChatTimersRef = useRef<NodeJS.Timeout[]>([]);
    // Câu chúc mừng khi đăng nhập thành công, hiện lúc nhân vật đã bật lên hết (null = chưa / không nói)
    const [successChat, setSuccessChat] = useState<string | null>(null);
    const [isHintDismissed, setIsHintDismissed] = useState(false);
    // Lần bấm Đăng nhập gần nhất bị chặn vì còn để trống ô (chưa gọi API)
    const [isEmptyAttempt, setIsEmptyAttempt] = useState(false);
    // Phản hồi sau mỗi lần đăng nhập thất bại: hiện khi nhân vật đã ló lên lại sau cú cộc và được ưu tiên hơn
    // các câu khi đang nhập (người dùng hay bấm Enter ngay trong ô Mật khẩu), cho tới khi người dùng gõ tiếp vào một ô.
    //   để trống -> "empty" | sai lần đầu -> "wrong" | sai từ lần 2 -> gợi ý "forgot"/"register" | khoá tạm -> "locked"
    const feedbackKind: keyof typeof HINT_CHATS = isLoginLocked
        ? 'locked'
        : isEmptyAttempt
            ? 'empty'
            : loginFailCount >= HINT_AFTER_FAILS
                ? (loginFailCount % 2 === 0 ? 'forgot' : 'register')
                : 'wrong';
    // Link được nhấp nháy theo gợi ý (khoá tạm => Quên mật khẩu)
    const hintTarget: 'forgot' | 'register' | null =
        feedbackKind === 'locked' || feedbackKind === 'forgot' ? 'forgot' : feedbackKind === 'register' ? 'register' : null;
    // Vừa bấm đổi giao diện: nhân vật ló lên nói về giao diện mới, ưu tiên hơn mọi bong bóng khác trong lúc hiện
    const isThemeChatVisible = !!themeChat && !mascotAction && mode === 'login';
    const isHintVisible =
        mode === 'login' &&
        (isLoginLocked || isEmptyAttempt || loginFailCount >= 1) &&
        !isHintDismissed &&
        mascotPeek &&
        !mascotAction &&
        !isThemeChatVisible;
    // Câu chào lúc mở trang: nhường chỗ khi người dùng gõ / bấm vào ô (tắt hẳn câu chào) hoặc đổi giao diện.
    // Hộp thoại tự đặt con trỏ vào ô Email lúc mở KHÔNG tính là "đang nhập", nên câu chào vẫn hiện.
    const isGreetingVisible =
        !!greetingChat &&
        mode === 'login' &&
        !mascotAction &&
        !isHintVisible &&
        !isThemeChatVisible;
    const isMascotHiding =
        !mascotAction &&
        !isHintVisible &&
        !isThemeChatVisible &&
        !isGreetingVisible &&
        isPasswordFocused &&
        mode === 'login';
    const isMascotPeeking =
        !mascotAction &&
        !isMascotHiding &&
        (pawsActive || mascotPeek || isThemeChatVisible || isGreetingVisible || (isEmailFocused && mode === 'login'));
    const isEmailPeeking =
        !mascotAction && !isHintVisible && !isThemeChatVisible && !isGreetingVisible && isEmailFocused && mode === 'login';
    // Đang nhập Email / Mật khẩu: nhân vật nói câu ngẫu nhiên và đổi câu sau vài giây
    const emailChat = useRotatingChat(EMAIL_CHATS, isEmailPeeking);
    const passwordChat = useRotatingChat(PASSWORD_CHATS, isMascotHiding);
    const hintChat = useRotatingChat(HINT_CHATS[feedbackKind], isHintVisible);

    /** Bấm đổi giao diện: chờ hiệu ứng chuyển màu xong rồi nhân vật nói một câu ngẫu nhiên, tự tắt sau vài giây */
    const handleThemeToggle = (nextTheme: 'light' | 'dark') => {
        themeChatTimersRef.current.forEach(clearTimeout);
        const lines = THEME_CHATS[nextTheme];
        const line = lines[pickAnyChat(lines.length)];
        setThemeChat(null);
        themeChatTimersRef.current = [
            setTimeout(() => setThemeChat(line), THEME_CHAT.delayMs),
            setTimeout(() => setThemeChat(null), THEME_CHAT.delayMs + THEME_CHAT.showMs),
        ];
    };
    // Tăng mỗi lần kích hoạt để remount đầu nhân vật => animation CSS luôn chạy lại từ đầu
    const [mascotRun, setMascotRun] = useState(0);
    const [mascotMetrics, setMascotMetrics] = useState<MascotMetrics>(DEFAULT_MASCOT_METRICS);
    const [isPasswordBonked, setIsPasswordBonked] = useState(false);
    const pawsTimerRef = useRef<NodeJS.Timeout | null>(null);
    const mascotTimersRef = useRef<NodeJS.Timeout[]>([]);
    const emailFieldRef = useRef<HTMLDivElement>(null);
    const passwordFieldRef = useRef<HTMLDivElement>(null);
    const mascotStageRef = useRef<HTMLDivElement>(null);
    const mascotHeadRef = useRef<HTMLDivElement>(null);
    const isSubmittingRef = useRef(false);
    const isAnyFieldBroken = brokenFields.email || brokenFields.password;

    const triggerPawsAnimation = () => {
        if (pawsTimerRef.current) {
            clearTimeout(pawsTimerRef.current);
        }
        setPawsActive(true);
        // Tự động thu hồi bàn tay sau 1.6 giây
        pawsTimerRef.current = setTimeout(() => {
            setPawsActive(false);
        }, 1600);
    };

    const clearMascotTimers = () => {
        mascotTimersRef.current.forEach(clearTimeout);
        mascotTimersRef.current = [];
    };

    const scheduleMascot = (fn: () => void, delay: number) => {
        mascotTimersRef.current.push(setTimeout(fn, delay));
    };

    const healFields = () => {
        if (isAnyFieldBroken) setBrokenFields({ email: false, password: false });
    };

    /**
     * Đo khoảng cách thực tế giữa mép trên nút Đăng nhập (vạch che đầu nhân vật)
     * với đáy ô Mật khẩu (trần cộc đầu) và đỉnh ô Email (điểm cao nhất khi phá vỡ).
     * Chia cho tỉ lệ scale của hộp thoại để không bị sai lệch khi hộp thoại đang zoom-in.
     */
    const measureMascot = () => {
        const stage = mascotStageRef.current;
        const head = mascotHeadRef.current;
        const passwordField = passwordFieldRef.current;
        const emailField = emailFieldRef.current;
        if (!stage || !head || !passwordField || !emailField || !stage.offsetWidth) return;

        const stageRect = stage.getBoundingClientRect();
        const scale = stageRect.width / stage.offsetWidth || 1;
        const lineY = stageRect.bottom; // mép trên nút Đăng nhập
        const headHeight = head.offsetHeight;
        if (!headHeight) return;

        const ceiling = (lineY - passwordField.getBoundingClientRect().bottom) / scale;
        const emailRect = emailField.getBoundingClientRect();
        const emailMiddle = (lineY - (emailRect.top + emailRect.bottom) / 2) / scale;

        const next: MascotMetrics = {
            hide: headHeight + 6,
            // Rê chuột: chỉ ló phần sừng/tai, chừa khe hở dưới ô Mật khẩu
            peek: headHeight - Math.max(ceiling - 8, 6),
            // Cộc đầu: đỉnh đầu chạm đúng đáy ô Mật khẩu
            contact: headHeight - Math.max(ceiling, 8),
        };
        setMascotMetrics((prev) =>
            prev.hide === next.hide && prev.peek === next.peek && prev.contact === next.contact
                ? prev
                : next
        );
        return { ceiling, emailMiddle, headHeight };
    };

    const triggerHeadBonk = () => {
        clearMascotTimers();
        measureMascot();
        setBrokenFields({ email: false, password: false });
        setIsPasswordBonked(false);
        setMascotPeek(false);
        setMascotAction('bonk');
        setMascotRun((run) => run + 1);
        // Mốc va chạm trùng keyframe 30% của animation mascot-bonk (0.8s)
        scheduleMascot(() => setIsPasswordBonked(true), MASCOT_BONK.impactMs);
        scheduleMascot(() => setIsPasswordBonked(false), MASCOT_BONK.impactMs + MASCOT_BONK.shakeMs);
        // Hết cú cộc (đầu đã trốn hẳn sau nút) => chờ một nhịp rồi tự ló lên lại.
        // Dùng hẹn giờ thay vì animationend để không bị kẹt khi trình duyệt không phát sự kiện đó.
        scheduleMascot(() => setMascotAction(null), MASCOT_BONK.durationMs);
        scheduleMascot(() => setMascotPeek(true), MASCOT_BONK.durationMs + MASCOT_REAPPEAR_DELAY_MS);
    };

    const triggerHeadBurst = (outcome: 'login' | 'pin' = 'login') => {
        clearMascotTimers();
        const m = measureMascot();
        setIsPasswordBonked(false);
        setMascotPeek(false);
        setSuccessChat(null);
        // Nhân vật bật lên hết thì nói câu chúc mừng (bốc ngẫu nhiên)
        const lines = outcome === 'pin' ? SUCCESS_PIN_CHATS : SUCCESS_CHATS;
        const line = lines[pickAnyChat(lines.length)];
        scheduleMascot(() => setSuccessChat(line), MASCOT_BURST.riseStartMs + MASCOT_BURST.riseMs);
        setMascotAction('burst');
        setMascotRun((run) => run + 1);
        // Đầu lùi xuống lấy đà rồi bật thẳng lên: xuyên ô Mật khẩu trước, ô Email vỡ ngay sau.
        // Thời điểm vỡ tính theo vị trí đỉnh đầu trong đoạn bật lên tuyến tính của keyframes mascot-burst;
        // nếu đầu không với tới ô Email thì ô Email vỡ do dư chấn ngay khi đầu bật lên hết.
        let passwordAt = MASCOT_BURST.riseStartMs + MASCOT_BURST.riseMs * 0.6;
        let emailAt = MASCOT_BURST.riseStartMs + MASCOT_BURST.riseMs + MASCOT_BURST.topImpactMs;
        if (m) {
            const h = m.headHeight;
            const crossAt = (y: number) =>
                MASCOT_BURST.riseStartMs +
                (y <= h ? MASCOT_BURST.riseMs * ((y + 6) / (h + 6)) : MASCOT_BURST.riseMs + MASCOT_BURST.topImpactMs);
            passwordAt = crossAt(m.ceiling + 6);
            emailAt = Math.max(passwordAt + 90, crossAt(m.emailMiddle));
        }
        scheduleMascot(() => setBrokenFields((f) => ({ ...f, password: true })), Math.round(passwordAt));
        scheduleMascot(() => setBrokenFields({ email: true, password: true }), Math.round(emailAt));
    };

    /**
     * Người dùng tự chuyển màn (Quên mật khẩu / Đăng ký / Quay lại / Đăng nhập): xoá thông báo của màn cũ
     * và mã PIN đang nhập dở. Chuyển màn do máy chủ trả về (sang PIN, xác thực xong) vẫn dùng setMode để giữ thông báo.
     */
    const switchMode = (nextMode: typeof mode) => {
        setError('');
        setSuccess('');
        setPin('');
        setMode(nextMode);
    };

    const resetFormState = () => {
        setSuccessChat(null);
        setIsEmptyAttempt(false);
        setLoginFailCount(0);
        setIsLoginLocked(false);
        setIsHintDismissed(false);
        setError('');
        setSuccess('');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setShowConfirmPassword(false);
        setName('');
        setVerificationCode('');
        setPin('');
        setPawsActive(false);
        setBrokenFields({ email: false, password: false });
        setMascotAction(null);
        setMascotPeek(false);
        setIsPasswordBonked(false);
    };

    const resetState = () => {
        if (pawsTimerRef.current) {
            clearTimeout(pawsTimerRef.current);
            pawsTimerRef.current = null;
        }
        clearMascotTimers();
        resetFormState();
    };

    // Đổi chế độ (login/register/...) => xoá trạng thái nhân vật & ô vỡ ngay trong lúc render
    const [mascotMode, setMascotMode] = useState(mode);
    if (mascotMode !== mode) {
        setMascotMode(mode);
        setSuccessChat(null);
        setBrokenFields({ email: false, password: false });
        setMascotAction(null);
        setMascotPeek(false);
        setIsPasswordBonked(false);
    }
    // Huỷ các mốc hẹn giờ còn treo của chế độ cũ (cleanup chạy khi mode đổi)
    useEffect(() => clearMascotTimers, [mode]);

    // Đo lại vị trí trần/đỉnh cho đầu nhân vật khi mở hộp thoại, đổi chế độ hoặc đổi kích thước cửa sổ
    useEffect(() => {
        if (!open || mode !== 'login') return;
        const frame = requestAnimationFrame(() => measureMascot());
        // Ảnh đầu nhân vật có thể tải xong sau lần đo đầu => theo dõi kích thước để đo lại
        const observer = new ResizeObserver(() => measureMascot());
        if (mascotHeadRef.current) observer.observe(mascotHeadRef.current);
        if (mascotStageRef.current) observer.observe(mascotStageRef.current);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [open, mode, error, mascotRun]);

    useEffect(() => clearMascotTimers, []);

    // Vừa mở hộp thoại (và màn hình chờ đã tắt): nhân vật ló lên chào và giới thiệu hôm nay, tự tắt sau vài giây
    useEffect(() => {
        if (!open || isPreloading) return;
        const showTimer = setTimeout(() => setGreetingChat(buildGreeting(new Date())), GREETING_CHAT.delayMs);
        const hideTimer = setTimeout(() => setGreetingChat(null), GREETING_CHAT.delayMs + GREETING_CHAT.showMs);
        return () => {
            clearTimeout(showTimer);
            clearTimeout(hideTimer);
        };
    }, [open, isPreloading]);
    useEffect(() => () => themeChatTimersRef.current.forEach(clearTimeout), []);

    const [prevOpenSync, setPrevOpenSync] = useState({ open, initialMode });
    if (prevOpenSync.open !== open || (open && prevOpenSync.initialMode !== initialMode)) {
        setPrevOpenSync({ open, initialMode });
        if (open) {
            setMode(initialMode);
            resetFormState();
        }
    }

    useEffect(() => {
        if (!open) return;
        if (pawsTimerRef.current) {
            clearTimeout(pawsTimerRef.current);
            pawsTimerRef.current = null;
        }
        mascotTimersRef.current.forEach(clearTimeout);
        mascotTimersRef.current = [];
    }, [open]);

    const handleSubmit = async (e?: React.FormEvent, overridePin?: string, overrideCode?: string) => {
        if (e) e.preventDefault();
        if (isLoading || isSubmittingRef.current) return;
        if (mode === 'forgot-password') return;

        // Kiểm tra hợp lệ khi đăng nhập: nếu chưa nhập tài khoản/mật khẩu, nhân vật cộc đầu vào ô mật khẩu rồi nhún xuống
        if (mode === 'login') {
            if (!email.trim() || !password) {
                triggerHeadBonk();
                setIsEmptyAttempt(true);
                setIsHintDismissed(false);
                hintChat.reroll();
                setError(!email.trim() ? 'Nhập email hoặc tên đăng nhập.' : 'Nhập mật khẩu.');
                return;
            }
            triggerPawsAnimation();
        }

        if (mode === 'register') {
            if (!name.trim()) {
                setError('Vui lòng nhập họ và tên.');
                return;
            }
            if (!email.trim()) {
                setError('Vui lòng nhập địa chỉ Gmail.');
                return;
            }
            if (!password) {
                setError('Vui lòng nhập mật khẩu.');
                return;
            }
            if (password !== confirmPassword) {
                setError('Mật khẩu xác nhận chưa khớp. Hãy nhập lại.');
                return;
            }

            const strength = getPasswordStrength(password);
            if (strength < 2) {
                setError('Mật khẩu cần đạt mức Trung bình trở lên. Hãy thử dùng ít nhất 8 ký tự và thêm chữ số.');
                return;
            }
        }

        const currentCode = (overrideCode !== undefined ? overrideCode : verificationCode).replace(/\D/g, '');
        if (mode === 'verify' && currentCode.length !== 6) {
            setError('Nhập đủ 6 chữ số của mã xác thực.');
            return;
        }

        const currentPin = (overridePin !== undefined ? overridePin : pin).replace(/\D/g, '');
        if (mode === 'pin' && currentPin.length !== 6) {
            setError('Nhập đủ 6 chữ số của mã PIN.');
            return;
        }

        isSubmittingRef.current = true;
        setIsLoading(true);
        setError('');
        setSuccess('');

        try {
            let url = '/api/auth/login';
            let payload = {};

            if (mode === 'login' || mode === 'pin') {
                url = '/api/auth/login';
                payload = { email, password, rememberMe, pin: mode === 'pin' ? currentPin : undefined };
            } else if (mode === 'register') {
                url = '/api/auth/register';
                payload = { email, password, name };
            } else if (mode === 'verify') {
                url = '/api/auth/verify';
                payload = { email, code: currentCode };
            }

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data: AuthResponse = await res.json();
            if (!res.ok) {
                const apiError = new Error(data.error || 'Không thể hoàn tất yêu cầu. Hãy thử lại.') as ApiError;
                apiError.status = res.status;
                throw apiError;
            }

            if (data.requirePin) {
                // Máy chủ chỉ yêu cầu PIN khi mật khẩu đã đúng => vẫn phát hiệu ứng phá vỡ 2 ô input trước khi sang bước PIN
                if (mode === 'login') {
                    triggerHeadBurst('pin');
                    await new Promise((resolve) => setTimeout(resolve, MASCOT_BURST_HOLD_MS));
                }
                setMode('pin');
                setSuccess(data.message || 'Nhập mã PIN để hoàn tất đăng nhập.');
                setIsLoading(false);
                setTimeout(() => {
                    document.getElementById('pin-input-0')?.focus();
                }, 100);
                return;
            }

            if (mode === 'login' || mode === 'pin') {
                if (!data.user) {
                    throw new Error('Chưa nhận được thông tin tài khoản. Hãy đăng nhập lại.');
                }
                if (mode === 'login') {
                    triggerHeadBurst();
                    // Đợi chuyển động ngửa hết lên và phá vỡ 2 ô input diễn ra trọn vẹn
                    await new Promise((resolve) => setTimeout(resolve, MASCOT_BURST_HOLD_MS));
                }
                notify.success(data.message || 'Đã đăng nhập');
                login(data.user);
                onOpenChange(false);
                router.refresh();
            } else if (mode === 'register') {
                notify.success(
                    data.requireVerification
                        ? 'Kiểm tra email để nhận mã xác thực.'
                        : 'Đã tạo tài khoản'
                );
                if (data.requireVerification) {
                    setMode('verify');
                } else {
                    setMode('login');
                }
            } else if (mode === 'verify') {
                setSuccess('Đã xác thực tài khoản. Bạn có thể đăng nhập.');
                setMode('login');
            }
        } catch (err: unknown) {
            const apiError = err as ApiError;
            const message = getErrorMessage(apiError);
            if (mode === 'login') {
                triggerHeadBonk();
                if (apiError.status === 401 || apiError.status === 429) {
                    if (apiError.status === 401) setLoginFailCount((count) => count + 1);
                    else setIsLoginLocked(true);
                    setIsEmptyAttempt(false);
                    setIsHintDismissed(false);
                    hintChat.reroll();
                }
            }
            if (apiError.status === 403) {
                notify.warning(
                    'Tài khoản chưa xác thực',
                    'Nhập mã xác thực trong email để tiếp tục.'
                );
                setMode('verify');
            } else if (apiError.status === 410) {
                notify.error(
                    'Đã hết hạn xác thực tài khoản',
                    'Hãy đăng ký lại để nhận mã mới.'
                );
                setMode('register');
            }
            setError(message);
            setTimeout(() => setPawsActive(false), 800);
        } finally {
            isSubmittingRef.current = false;
            setIsLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            disablePointerDismissal={true}
            onOpenChange={(val, eventDetails) => {
                if (!val && eventDetails?.reason === 'outside-press') {
                    return;
                }
                onOpenChange(val);
                if (!val) resetState();
            }}
        >
            <DialogContent
                initialFocus={false}
                showCloseButton={showCloseButton}
                overlayClassName="bg-white/95 dark:bg-black/85"
                topActions={
                    <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-50">
                        <ThemeToggle
                            onToggle={handleThemeToggle}
                            variant="ghost"
                            className="border-0 ring-0 shadow-none bg-transparent hover:bg-transparent dark:hover:bg-transparent active:bg-transparent dark:active:bg-transparent text-foreground cursor-pointer"
                        />
                    </div>
                }
                className={cn(
                    "sm:max-w-md max-h-[90vh] sm:max-h-[85vh] p-4 sm:p-6 overscroll-contain no-scrollbar bg-transparent border-0 ring-0 shadow-none",
                    // Khi linh vật cộc đầu / phá vỡ ô input, đầu và mảnh vỡ bay ra ngoài khung:
                    // để tràn tự do thay vì tạo vùng cuộn (không cắt hình, không bật thanh cuộn)
                    mascotAction || isAnyFieldBroken ? "overflow-visible" : "overflow-y-auto"
                )}
            >
                <DialogHeader className="mb-1 sm:mb-2">
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={mode}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.16, ease: APPLE_EASE }}
                        >
                            <DialogTitle className="text-xl sm:text-2xl font-bold text-center text-foreground mb-1 sm:mb-2">
                                {mode === 'login' && 'Chào mừng bạn trở lại'}
                                {mode === 'register' && 'Tạo tài khoản'}
                                {mode === 'forgot-password' && 'Quên mật khẩu?'}
                                {mode === 'verify' && 'Xác thực email'}
                                {mode === 'pin' && 'Nhập mã PIN'}
                            </DialogTitle>
                            <DialogDescription className="text-xs sm:text-sm text-center text-neutral-600 dark:text-neutral-100">
                                {mode === 'login' && 'Đăng nhập để đọc truyện và lưu vị trí đọc.'}
                                {mode === 'register' && 'Dùng địa chỉ Gmail để nhận mã xác thực.'}
                                {mode === 'forgot-password' && 'Liên hệ quản trị viên để nhận liên kết đặt lại mật khẩu qua email.'}
                                {mode === 'verify' && 'Nhập mã gồm 6 chữ số trong email. Mã có hiệu lực 15 phút.'}
                                {mode === 'pin' && 'Mã PIN sẽ được kiểm tra khi bạn nhập đủ 6 chữ số.'}
                            </DialogDescription>
                        </motion.div>
                    </AnimatePresence>
                </DialogHeader>

                <AnimatePresence initial={false}>
                    {error && (
                        <motion.p
                            key={`error-${error}`}
                            role="alert"
                            aria-live="assertive"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18, ease: APPLE_EASE }}
                            className="text-sm font-medium text-red-600 dark:text-red-400 text-center"
                        >
                            {error}
                        </motion.p>
                    )}

                    {success && (
                        <motion.p
                            key={`success-${success}`}
                            role="status"
                            aria-live="polite"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18, ease: APPLE_EASE }}
                            className="text-sm font-medium text-emerald-600 dark:text-emerald-400 text-center"
                        >
                            {success}
                        </motion.p>
                    )}
                </AnimatePresence>

                <form
                    onSubmit={handleSubmit}
                    noValidate
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    className="space-y-4 mt-4"
                >
                    {mode === 'register' && (
                        <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                            className="relative"
                        >
                            <User className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                            <Input
                                type="text"
                                name="register_fullname"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                                placeholder="Họ và tên"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="pl-10 bg-white/80 dark:bg-transparent shadow-xs"
                                required
                            />
                        </motion.div>
                    )}

                    {mode === 'forgot-password' && (
                        <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                            className="space-y-4 text-center"
                        >
                            <div className="space-y-2 rounded-[10px] border border-border bg-secondary/50 p-4 text-left">
                                <p className="text-sm leading-relaxed text-foreground">
                                    Trên trang Liên hệ, nhập email bạn dùng để đăng nhập. Trong phần tin nhắn, hãy ghi “Tôi muốn đặt lại mật khẩu”.
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Đừng gửi mật khẩu, mã PIN hoặc mã xác thực.
                                </p>
                            </div>
                            <motion.div whileTap={{ scale: 0.96 }} transition={TACTILE_SPRING} className="inline-block">
                                <Link
                                    href="/contact"
                                    onClick={() => onOpenChange(false)}
                                    className="inline-flex items-center justify-center rounded-[8px] bg-primary px-4 py-2 text-xs sm:text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                                >
                                    Mở trang Liên hệ
                                </Link>
                            </motion.div>
                        </motion.div>
                    )}

                    {mode !== 'pin' && mode !== 'verify' && mode !== 'forgot-password' && (
                        <BrokenInputWrapper
                            ref={emailFieldRef}
                            isBroken={brokenFields.email && mode === 'login'}
                            className={isPasswordBonked ? "animate-field-aftershock" : undefined}
                        >
                            <Mail
                                className={cn(
                                    "absolute left-3 top-3 h-4 w-4 text-neutral-400 transition-all duration-300",
                                    brokenFields.email && mode === 'login' && "text-red-500 dark:text-red-400 transform -rotate-3 translate-y-0.5"
                                )}
                            />
                            <Input
                                type="text"
                                name="sutie_login_id"
                                autoComplete="off"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                data-lpignore="true"
                                data-1p-ignore="true"
                                data-form-type="other"
                                placeholder="Email hoặc tên đăng nhập"
                                onPointerDown={() => setGreetingChat(null)}
                                value={email}
                                onFocus={() => {
                                    healFields();
                                    setIsEmailFocused(true);
                                    emailChat.reroll();
                                }}
                                onBlur={() => setIsEmailFocused(false)}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    setGreetingChat(null);
                                    setIsHintDismissed(true);
                                    healFields();
                                    if (pawsActive) setPawsActive(false);
                                }}
                                className={cn(
                                    "pl-10 bg-white/80 dark:bg-transparent shadow-xs transition-colors",
                                    brokenFields.email && mode === 'login' && "border-transparent text-red-500 dark:text-red-400 placeholder:text-red-400/70"
                                )}
                                required
                            />
                        </BrokenInputWrapper>
                    )}

                    {mode !== 'forgot-password' && mode !== 'verify' && mode !== 'pin' && (
                        <div className="space-y-4">
                            <BrokenInputWrapper
                                ref={passwordFieldRef}
                                isBroken={brokenFields.password && mode === 'login'}
                                className={isPasswordBonked ? "animate-field-bonked" : undefined}
                            >
                                <Lock
                                    className={cn(
                                        "absolute left-3 top-3 h-4 w-4 text-neutral-400 transition-all duration-300",
                                        brokenFields.password && mode === 'login' && "text-red-500 dark:text-red-400 transform -rotate-3 translate-y-0.5"
                                    )}
                                />
                                <Input
                                    type={showPassword && password.length > 0 ? 'text' : 'password'}
                                    name="sutie_login_secret"
                                    autoComplete="new-password"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    data-lpignore="true"
                                    data-1p-ignore="true"
                                    data-form-type="other"
                                    placeholder="Mật khẩu"
                                    onPointerDown={() => setGreetingChat(null)}
                                    value={password}
                                    onFocus={() => {
                                        healFields();
                                        setIsPasswordFocused(true);
                                        passwordChat.reroll();
                                    }}
                                    onBlur={() => setIsPasswordFocused(false)}
                                    onChange={(e) => {
                                        const nextPassword = e.target.value;
                                        setPassword(nextPassword);
                                        setGreetingChat(null);
                                        setIsHintDismissed(true);
                                        if (!nextPassword) setShowPassword(false);
                                        healFields();
                                        if (pawsActive) setPawsActive(false);
                                    }}
                                    className={cn(
                                        "pl-10 pr-10 bg-white/80 dark:bg-transparent shadow-xs transition-colors",
                                        brokenFields.password && mode === 'login' && "border-transparent text-red-500 dark:text-red-400 placeholder:text-red-400/70"
                                    )}
                                    required
                                />
                                {password.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((current) => !current)}
                                        onMouseDown={(event) => event.preventDefault()}
                                        // Tab sang nút hiện/ẩn mật khẩu vẫn tính là đang nhập mật khẩu => nhân vật tiếp tục trốn
                                        onFocus={() => setIsPasswordFocused(true)}
                                        onBlur={() => setIsPasswordFocused(false)}
                                        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-neutral-400 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                        aria-pressed={showPassword}
                                        title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                )}
                            </BrokenInputWrapper>

                            {mode === 'register' && password.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.18, ease: APPLE_EASE }}
                                    className="space-y-1.5 px-1"
                                >
                                    <div className="flex gap-1.5 h-1.5">
                                        {[1, 2, 3, 4].map((level) => {
                                            const strength = getPasswordStrength(password);
                                            let bgColor = 'bg-transparent';
                                            if (strength >= level) {
                                                if (strength === 1) bgColor = 'bg-red-500';
                                                else if (strength === 2) bgColor = 'bg-orange-500';
                                                else if (strength === 3) bgColor = 'bg-yellow-500';
                                                else if (strength === 4) bgColor = 'bg-emerald-500';
                                            }
                                            return (
                                                <div
                                                    key={level}
                                                    className="relative flex-1 overflow-hidden rounded-[8px] bg-red-100 dark:bg-red-900/30"
                                                >
                                                    <motion.div
                                                        initial={false}
                                                        animate={{ scaleX: strength >= level ? 1 : 0 }}
                                                        transition={{ duration: 0.22, ease: APPLE_EASE }}
                                                        className={cn('h-full w-full origin-left transition-colors duration-300', bgColor)}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="text-[11px] font-medium text-right text-neutral-500 dark:text-neutral-400">
                                        {getPasswordStrength(password) === 0 && 'Rất yếu'}
                                        {getPasswordStrength(password) === 1 && 'Yếu'}
                                        {getPasswordStrength(password) === 2 && 'Trung bình'}
                                        {getPasswordStrength(password) === 3 && 'Khá'}
                                        {getPasswordStrength(password) === 4 && 'Mạnh'}
                                    </div>
                                </motion.div>
                            )}

                            {mode === 'register' && (
                                <motion.div
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.2, delay: 0.03, ease: APPLE_EASE }}
                                    className="relative"
                                >
                                    <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                                    <Input
                                        type={showConfirmPassword && confirmPassword.length > 0 ? 'text' : 'password'}
                                        name="register_confirm_credential"
                                        autoComplete="new-password"
                                        autoCorrect="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        data-lpignore="true"
                                        data-1p-ignore="true"
                                        data-form-type="other"
                                        placeholder="Xác nhận mật khẩu"
                                        value={confirmPassword}
                                        onChange={(e) => {
                                            const nextConfirmPassword = e.target.value;
                                            setConfirmPassword(nextConfirmPassword);
                                            if (!nextConfirmPassword) setShowConfirmPassword(false);
                                        }}
                                        className="pl-10 pr-10 bg-white/80 dark:bg-transparent shadow-xs"
                                        required
                                    />
                                    {confirmPassword.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword((current) => !current)}
                                            onMouseDown={(event) => event.preventDefault()}
                                            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-neutral-400 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                            aria-label={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                                            aria-pressed={showConfirmPassword}
                                            title={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                                        >
                                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    )}
                                </motion.div>
                            )}
                        </div>
                    )}

                    {mode === 'verify' && (
                        <motion.div
                            key="verify-slots"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                        >
                            <OtpPinSlots
                                value={verificationCode}
                                onChange={setVerificationCode}
                                onComplete={(finalCode) => handleSubmit(undefined, undefined, finalCode)}
                                idPrefix="otp"
                                label="Mã xác thực gồm 6 chữ số"
                                disabled={isLoading}
                            />
                        </motion.div>
                    )}

                    {mode === 'pin' && (
                        <motion.div
                            key="pin-slots"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, ease: APPLE_EASE }}
                        >
                            <OtpPinSlots
                                value={pin}
                                onChange={setPin}
                                onComplete={(finalPin) => handleSubmit(undefined, finalPin)}
                                idPrefix="pin-input"
                                label="Mã PIN gồm 6 chữ số"
                                numericInputMode
                                disabled={isLoading}
                            />
                        </motion.div>
                    )}

                    {mode === 'login' && (
                        <div className="flex items-center justify-end">
                            <motion.button
                                whileTap={{ scale: 0.96 }}
                                transition={TACTILE_SPRING}
                                type="button"
                                onClick={() => switchMode('forgot-password')}
                                className={cn(
                                    "text-xs text-neutral-600 dark:text-neutral-300 hover:text-primary dark:hover:text-primary transition-colors",
                                    isHintVisible && hintTarget === 'forgot' && "mascot-hint-pulse"
                                )}
                            >
                                Quên mật khẩu?
                            </motion.button>
                        </div>
                    )}

                    {/* Chế độ PIN không có nút: mã tự gửi khi nhập/dán đủ 6 số, chỉ hiện vòng xoay khi đang xác minh */}
                    {mode === 'pin' && isLoading && (
                        <div className="flex justify-center" role="status" aria-label="Đang kiểm tra mã PIN…">
                            <Loader2 className="w-5 h-5 animate-spin text-neutral-500 dark:text-neutral-300" />
                        </div>
                    )}

                    {mode !== 'pin' && mode !== 'forgot-password' && (
                        <div
                            className="relative group @container"
                            onPointerEnter={() => {
                                if (mode === 'login') measureMascot();
                            }}
                        >
                            {mode === 'login' && (
                                <>
                                    {/*
                                      Sân khấu của đầu nhân vật half_head: đáy sân khấu trùng mép trên nút Đăng nhập
                                      và bị cắt (clip-path) tại đó => đầu trông như trồi lên từ phía sau/dưới nút.
                                    */}
                                    <div
                                        ref={mascotStageRef}
                                        aria-hidden
                                        className="mascot-stage absolute inset-x-0 bottom-full h-[260px] pointer-events-none select-none z-10"
                                        style={{
                                            '--mascot-hide': `${mascotMetrics.hide}px`,
                                            '--mascot-peek': `${mascotMetrics.peek}px`,
                                            '--mascot-contact': `${mascotMetrics.contact}px`,
                                        } as React.CSSProperties}
                                    >
                                        <div
                                            key={mascotRun}
                                            ref={mascotHeadRef}
                                            className={cn(
                                                "mascot-head absolute bottom-0 inset-x-0 mx-auto w-[130px] sm:w-[150px]",
                                                mascotAction === 'bonk' && "animate-mascot-bonk",
                                                mascotAction === 'burst' && "animate-mascot-burst",
                                                !mascotAction && "mascot-head-idle",
                                                isMascotPeeking && "mascot-head-peek",
                                                isMascotHiding && "mascot-head-hiding"
                                            )}
                                        >
                                            <Image
                                                src="/images_login/half_head_2_trimmed.webp"
                                                alt=""
                                                width={450}
                                                height={255}
                                                sizes="(min-width: 640px) 150px, 130px"
                                                className="w-full h-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]"
                                                draggable={false}
                                                priority
                                            />
                                        </div>

                                        {/* Tia "CỘC!" vàng viền cam bung ra hai bên đỉnh đầu, ngay tại điểm va vào đáy ô Mật khẩu */}
                                        {isPasswordBonked && (
                                            <div
                                                className="absolute inset-x-0 mx-auto w-[124px] sm:w-[144px]"
                                                style={{ bottom: `${Math.max(mascotMetrics.hide - 6 - mascotMetrics.contact - 4, 0)}px` }}
                                            >
                                                <ImpactBurst side="left" className="absolute left-0 bottom-0" />
                                                <ImpactBurst side="right" className="absolute right-0 bottom-0" />
                                            </div>
                                        )}
                                    </div>

                                    {/* Bong bóng chào ngẫu nhiên ("Hey!"...) bật ra cạnh đầu nhân vật khi rê chuột vào nút (ẩn khi đang cộc / bật phá / nhập mật khẩu) */}
                                    {/* Đăng nhập thành công: nhân vật bật lên hết rồi nói câu chúc mừng ngay trên góc phải đỉnh đầu */}
                                    {mascotAction === 'burst' && successChat && (
                                        <MascotBubble
                                            key={successChat}
                                            text={successChat}
                                            charMs={SUCCESS_CHAT_CHAR_MS}
                                            anchor="head-right"
                                            className="whitespace-nowrap py-0.5 text-[11px] sm:text-xs leading-snug"
                                            // Đáy bong bóng cao hơn đỉnh đầu (đã bật hết: cao hide - 6 px) một chút
                                            style={{ bottom: `calc(100% + ${Math.max(mascotMetrics.hide - 6 + 6, 60)}px)` }}
                                        />
                                    )}

                                    {/* Vừa mở trang: nhân vật ló lên chào và giới thiệu hôm nay */}
                                    {isGreetingVisible && greetingChat && (
                                        <MascotBubble
                                            key={greetingChat}
                                            text={greetingChat}
                                            anchor="head-right"
                                            className="whitespace-nowrap py-0.5 text-[11px] sm:text-xs leading-snug"
                                            style={{ bottom: `calc(100% + ${Math.max(mascotMetrics.hide - 6 - mascotMetrics.peek + 10, 18)}px)` }}
                                        />
                                    )}

                                    {/* Vừa đổi giao diện Sáng / Tối: nhân vật ló lên nói về giao diện mới */}
                                    {isThemeChatVisible && themeChat && (
                                        <MascotBubble
                                            key={themeChat}
                                            text={themeChat}
                                            anchor="head-right"
                                            className="whitespace-nowrap py-0.5 text-[11px] sm:text-xs leading-snug"
                                            style={{ bottom: `calc(100% + ${Math.max(mascotMetrics.hide - 6 - mascotMetrics.peek + 10, 18)}px)` }}
                                        />
                                    )}

                                    {/* Sau khi thất bại: than để trống / sai, hoặc gợi ý Quên mật khẩu / Đăng ký (link tương ứng nhấp nháy) */}
                                    {isHintVisible && (
                                        <MascotBubble
                                            key={`${feedbackKind}-${hintChat.index}`}
                                            text={hintChat.text}
                                            anchor="head-right"
                                            className="whitespace-nowrap py-0.5 text-[11px] sm:text-xs leading-snug"
                                            style={{ bottom: `calc(100% + ${Math.max(mascotMetrics.hide - 6 - mascotMetrics.peek + 10, 18)}px)` }}
                                        />
                                    )}

                                    {/* Đang nhập mật khẩu: đầu trốn hẳn, bong bóng nói chuyện ngay trên đôi tay */}
                                    {isMascotHiding && (
                                        <MascotBubble
                                            key={passwordChat.index}
                                            text={passwordChat.text}
                                            anchor="paws"
                                            className="whitespace-nowrap px-2.5 py-0.5 text-[11px] leading-snug"
                                            style={{ bottom: 'calc(100% + 17px)' }}
                                        />
                                    )}

                                    {/* Đang nhập Email: đầu ló lên xem, bong bóng hỏi ở góc trên bên phải đầu */}
                                    {isEmailPeeking && (
                                        <MascotBubble
                                            key={emailChat.index}
                                            text={emailChat.text}
                                            anchor="head-right"
                                            className="whitespace-nowrap py-0.5 text-[11px] sm:text-xs leading-snug"
                                            // Đáy bong bóng = đáy ô Mật khẩu + 2px (ceiling = hide - 6 - peek + 8) => luôn nằm trên hàng "Quên mật khẩu?"
                                            style={{ bottom: `calc(100% + ${Math.max(mascotMetrics.hide - 6 - mascotMetrics.peek + 10, 18)}px)` }}
                                        />
                                    )}

                                    {/* Đôi bàn tay mèo đặt ở mép trên của nút đăng nhập */}
                                    <div className="absolute -top-[14px] sm:-top-[16px] left-1/2 -translate-x-1/2 pointer-events-none select-none z-20">
                                        <div
                                            className={cn(
                                                "w-[110px] sm:w-[130px] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                                                "opacity-0 -translate-y-3.5 scale-90",
                                                "group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100",
                                                // Khi bật phá ô: đầu lùi xuống nhưng đôi tay vẫn bám mép nút
                                                (isMascotPeeking || isMascotHiding || mascotAction === 'burst') && "opacity-100 translate-y-0 scale-100"
                                            )}
                                        >
                                            <Image
                                                src="/images_login/cat_two_paws.webp"
                                                alt=""
                                                width={647}
                                                height={136}
                                                sizes="(min-width: 640px) 130px, 110px"
                                                className={cn(
                                                    "w-full h-auto drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]",
                                                    mascotAction === 'burst' && "animate-paws-brace"
                                                )}
                                                priority
                                            />
                                        </div>
                                    </div>
                                </>
                            )}
                            <motion.div
                                whileTap={isLoading || (mode === 'verify' && !/^\d{6}$/.test(verificationCode)) ? undefined : { scale: 0.98 }}
                                transition={TACTILE_SPRING}
                            >
                                <Button
                                    type="submit"
                                    onClick={() => {
                                        if (mode === 'login' && email.trim() && password) {
                                            triggerPawsAnimation();
                                        }
                                    }}
                                    disabled={isLoading || (mode === 'verify' && !/^\d{6}$/.test(verificationCode))}
                                    className="rounded-[8px] w-full shadow-lg h-9 sm:h-10 text-sm font-medium"
                                >
                                    {isLoading ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <>
                                            {mode === 'login' && 'Đăng nhập'}
                                            {mode === 'register' && 'Đăng ký'}
                                            {mode === 'verify' && 'Xác thực'}
                                        </>
                                    )}
                                </Button>
                            </motion.div>
                        </div>
                    )}
                </form>

                <div className="mt-4 sm:mt-6 text-center text-xs sm:text-sm text-neutral-500 dark:text-neutral-300">
                    <AnimatePresence mode="wait" initial={false}>
                        {mode === 'login' && (
                            <motion.p
                                key="footer-login"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.16, ease: APPLE_EASE }}
                            >
                                Chưa có tài khoản?{' '}
                                <motion.button
                                    whileTap={{ scale: 0.96 }}
                                    transition={TACTILE_SPRING}
                                    type="button"
                                    onClick={() => switchMode('register')}
                                    className={cn(
                                        "text-primary font-semibold hover:underline decoration-2",
                                        isHintVisible && hintTarget === 'register' && "mascot-hint-pulse"
                                    )}
                                >
                                    Đăng ký
                                </motion.button>
                            </motion.p>
                        )}
                        {mode === 'pin' && (
                            <motion.p
                                key="footer-pin"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.16, ease: APPLE_EASE }}
                            >
                                Bạn muốn dùng tài khoản khác?{' '}
                                <motion.button
                                    whileTap={{ scale: 0.96 }}
                                    transition={TACTILE_SPRING}
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className="text-primary font-semibold hover:underline decoration-2"
                                >
                                    Về đăng nhập
                                </motion.button>
                            </motion.p>
                        )}
                        {(mode === 'register' || mode === 'forgot-password' || mode === 'verify') && (
                            <motion.p
                                key="footer-back"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.16, ease: APPLE_EASE }}
                            >
                                {mode !== 'forgot-password' && 'Đã có tài khoản? '}
                                <motion.button
                                    whileTap={{ scale: 0.96 }}
                                    transition={TACTILE_SPRING}
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className="text-primary font-semibold hover:underline decoration-2"
                                >
                                    {mode === 'forgot-password' ? 'Quay lại đăng nhập' : 'Đăng nhập'}
                                </motion.button>
                            </motion.p>
                        )}
                    </AnimatePresence>
                </div>
            </DialogContent>
        </Dialog>
    );
}
