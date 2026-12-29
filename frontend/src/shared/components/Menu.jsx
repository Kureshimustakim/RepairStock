import { useEffect, useRef } from 'react';
import { usePresence } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

/** A small menu under its button. Closes on a click outside, Esc or a choice;
 * the arrow keys go through the choices. setOpen('key') opens it from the
 * keyboard: at once, with the first choice ready for Enter. */
export function Menu({ open, setOpen, button, align = 'right', className, children }) {
    const box = useRef(null);
    const { here, ref } = usePresence(open, 130);
    const byKey = open === 'key';

    useEffect(() => {
        if (!open) return undefined;
        if (byKey) ref.current?.querySelector('a, button')?.focus();
        const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [open, byKey, setOpen, ref]);

    const onKey = (e) => {
        if (!open) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            setOpen(false);
            box.current?.querySelector('button')?.focus();
            return;
        }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const items = [...(ref.current?.querySelectorAll('a, button') || [])];
        const i = items.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? i + 1 : i < 0 ? -1 : i - 1;
        items.at(next % items.length)?.focus();
    };

    return (
        <div ref={box} className="relative" onKeyDown={onKey}>
            {button}
            {here && (
                <div ref={ref} data-instant={byKey || undefined}
                    className={cn('menu-pop absolute top-full mt-2 bg-popover rounded-2xl shadow-float p-1.5 z-50', align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right', className)}>
                    {children}
                </div>
            )}
        </div>
    );
}
