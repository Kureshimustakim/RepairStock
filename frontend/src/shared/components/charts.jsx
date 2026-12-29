import { useState } from 'react';
import { appOpening } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

/* The app's small charts. The amount is always written beside them, so they are
 * only a picture of it (hidden from screen readers). */

/** Thin bar: how big `value` is, out of `total`. */
export function Bar({ value, total, className }) {
    const [draw] = useState(appOpening);
    // Even a very small amount shows as a dot; nothing shows nothing
    const part = value > 0 && total > 0 ? Math.min(1, Math.max(0.02, value / total)) : 0;
    return (
        <span aria-hidden="true" className="block h-1.5 rounded-full bg-primary-soft overflow-hidden">
            <span className={cn('bar-fill block h-full rounded-full bg-primary', draw && 'bar-draw', className)} style={{ transform: `translateX(${(part - 1) * 100}%)` }} />
        </span>
    );
}

/** One thin bar cut into its parts, with a gap between them.
 * parts: [{ key, value, className }]; a legend beside it gives the names. */
export function SplitBar({ parts, className }) {
    const [draw] = useState(appOpening);
    const some = parts.filter((p) => p.value > 0);
    return (
        <div aria-hidden="true" className={cn('h-2 rounded-full overflow-hidden', !some.length && 'bg-primary-soft', className)}>
            <div className={cn('flex h-full gap-0.5', draw && 'bar-draw')}>
                {some.map((p) => <span key={p.key} className={cn('h-full min-w-1.5', p.className)} style={{ flex: `${p.value} 0 0%` }} />)}
            </div>
        </div>
    );
}

/** Ring around a short text: how big `value` is, out of `max`. */
export function Ring({ value, max, children }) {
    const [draw] = useState(appOpening);
    const part = value > 0 && max > 0 ? Math.max(0.03, value / max) : 0;
    const circle = { cx: 20, cy: 20, r: 17, fill: 'none', strokeWidth: 3 };
    return (
        <span className="relative w-11 h-11 flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle {...circle} className="stroke-primary-soft" />
                <circle {...circle} pathLength="1" strokeLinecap="round" strokeDasharray="1 1.2" strokeDashoffset={part ? 1 - part : 1.1}
                    className={cn('ring-fill stroke-chart-2', draw && 'ring-draw')} />
            </svg>
            <span className="text-sm font-semibold tabular-nums">{children}</span>
        </span>
    );
}
