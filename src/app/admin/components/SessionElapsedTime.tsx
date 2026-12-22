'use client';

import { useEffect, useState } from 'react';

function formatSessionTime(sec: number): string {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
        return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
}

export function SessionElapsedTime({
    as: Component = 'span',
    className,
}: {
    as?: 'p' | 'span';
    className?: string;
}) {
    const [sessionSeconds, setSessionSeconds] = useState(0);

    useEffect(() => {
        const start = Date.now();
        const timer = setInterval(() => {
            setSessionSeconds(Math.floor((Date.now() - start) / 1000));
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    return <Component className={className}>{formatSessionTime(sessionSeconds)}</Component>;
}
