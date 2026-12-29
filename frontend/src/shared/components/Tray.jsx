import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';

/** A row of choices in one tray, each as wide as its own word (computer: the
 * pages, the repair filters). The dark pill slides to the chosen one and the
 * words change colour as it passes over them: a second, lit row lies on top and
 * only shows where the pill is.
 * items: [{ key, el, lit }]: the real link or button, and its words for the lit
 * row. itemClass: the size of one choice, for both. at: which one is chosen. */
export function Tray({ items, at, itemClass, className, ...props }) {
    const row = useRef(null);
    const [pill, setPill] = useState(null);

    useLayoutEffect(() => {
        const el = row.current;
        const measure = () => {
            const on = el.children[at];
            setPill(on ? `inset(0 ${el.offsetWidth - on.offsetLeft - on.offsetWidth}px 0 ${on.offsetLeft}px round 999px)` : null);
        };
        measure();
        // Again when a word or the window gets another size
        const watch = new ResizeObserver(measure);
        [el, ...el.children].forEach((x) => watch.observe(x));
        return () => watch.disconnect();
    }, [at, items.length]);

    return (
        <div className={cn('relative flex p-1 rounded-full bg-primary-soft', className)} {...props}>
            <div ref={row} className="relative flex flex-1 min-w-0">
                {items.map(({ key, el }) => <span key={key} className="flex-auto flex [&>*]:flex-auto">{el}</span>)}
            </div>
            {pill && (
                <div aria-hidden="true" className="tray-pill absolute inset-1 flex bg-primary text-primary-foreground pointer-events-none" style={{ clipPath: pill }}>
                    {items.map(({ key, lit }) => <span key={key} className={cn('flex-auto', itemClass)}>{lit}</span>)}
                </div>
            )}
        </div>
    );
}
