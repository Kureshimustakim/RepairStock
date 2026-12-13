import { useEffect, useRef, useState } from 'react';

const APP_START = typeof performance !== 'undefined' ? performance.now() : 0;
// Counts only while the app is opening (first few seconds), not on every
// visit to Home; and never with the phone's "reduce motion" setting.
const reduceMotion = () => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    || performance.now() - APP_START > 4000;

/** A number that counts up quickly (about half a second) to its value when
 * the app opens, then
 * stays exact. `format` turns the number into text (e.g. rupeeShort);
 * `step` rounds while counting (100 for paise, so it counts whole rupees). */
export function CountUp({ value, format = (n) => n, duration = 600, step = 1 }) {
    const target = Number(value) || 0;
    const [shown, setShown] = useState(reduceMotion() ? target : 0);
    const from = useRef(reduceMotion() ? target : 0);

    useEffect(() => {
        if (reduceMotion() || from.current === target) {
            from.current = target;
            setShown(target);
            return undefined;
        }
        const start = performance.now();
        const begin = from.current;
        let frame;
        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - (1 - t) ** 3;
            setShown(t < 1 ? Math.round((begin + (target - begin) * eased) / step) * step : target);
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        from.current = target;
        return () => cancelAnimationFrame(frame);
    }, [target, duration, step]);

    return <>{format(shown)}</>;
}
