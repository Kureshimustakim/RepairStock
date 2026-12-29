import { useEffect, useRef, useState } from 'react';
import { appOpening, lessMotion } from '@/shared/lib/motion';

/** A number that counts up from 0 when the app opens, and from the old amount
 * to the new one when it changes while the owner looks at it; otherwise it is
 * just there. It always ends on the exact value. `format` turns the number into
 * text (e.g. rupee); `step` rounds while counting (100 for paise, so it counts
 * whole rupees). */
export function CountUp({ value, format = (n) => n, duration = 600, step = 1 }) {
    const target = Number(value) || 0;
    const [shown, setShown] = useState(() => (appOpening() ? 0 : target));
    const from = useRef(shown);

    useEffect(() => {
        const begin = from.current;
        from.current = target;
        if (begin === target || lessMotion()) {
            setShown(target);
            return undefined;
        }
        const start = performance.now();
        let frame;
        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - (1 - t) ** 3;
            setShown(t < 1 ? Math.round((begin + (target - begin) * eased) / step) * step : target);
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target, duration, step]);

    return <>{format(shown)}</>;
}
