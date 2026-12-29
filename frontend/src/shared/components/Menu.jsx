import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { usePresence } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

/** One choice in a menu. */
export const menuRow = 'w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-left transition-colors';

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

/** A round button that says what is chosen; the choices open under it with a tick
 * at the current one. options: [[value, name, short name for the button?], ...]. */
export function PickMenu({ label, icon: Icon, options, value, onChange, className }) {
    const [open, setOpen] = useState(false);
    const [, name, short] = options.find(([key]) => key === value) || options[0];
    return (
        <Menu open={open} setOpen={setOpen} className="w-52" button={(
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={!!open} aria-label={`${label}: ${name}`}
                className={cn('pressable h-8 pl-2.5 pr-3 rounded-full border border-border bg-card text-[13px] font-medium text-ink-2 whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-muted hover:text-foreground active:bg-muted', className)}>
                <Icon size={15} aria-hidden="true" /> {short || name}
            </button>
        )}>
            <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">{label}</p>
            {options.map(([key, text]) => (
                <button key={key} type="button" aria-pressed={key === value} onClick={() => { onChange(key); setOpen(false); }}
                    className={cn(menuRow, 'justify-between', key === value ? 'bg-brand-soft' : 'hover:bg-muted active:bg-muted')}>
                    {text} {key === value && <Check size={16} className="text-brand-ink" aria-hidden="true" />}
                </button>
            ))}
        </Menu>
    );
}
