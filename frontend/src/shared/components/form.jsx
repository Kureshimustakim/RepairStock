import { useLayoutEffect, useRef } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { Input, fieldLook } from '@/shared/ui/input';
import { Fold } from '@/shared/components/Fold';
import { toPaise } from '@/shared/lib/format';
import { lessMotion } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

export function Field({ label, hint, children, className }) {
    return (
        <label className={cn('block space-y-1.5', className)}>
            <span className="block text-[13px] font-medium text-ink-2">{label}</span>
            {children}
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
        </label>
    );
}

/** A line that says what is missing or wrong. It folds in and out, so nothing
 * around it jumps. Above a Save button it leaves the button where it is.
 * tone: quiet (still missing), error, warning (asks to look twice). */
const HINT = {
    quiet: 'pb-2 text-[13px] text-muted-foreground text-center',
    error: 'pt-1.5 text-[13px] text-destructive',
    warning: 'p-2.5 text-sm text-warning bg-warning-soft rounded-xl',
};
export function Hint({ children, tone = 'quiet', className }) {
    return (
        <Fold open={!!children}>
            <p role={tone === 'quiet' ? undefined : 'alert'} className={cn(HINT[tone], className)}>{children}</p>
        </Fold>
    );
}

/** One choice out of a few, side by side in a tray; the pill behind the chosen
 * one slides over to the next. All parts are as wide as the widest label.
 * options: [[value, label, Icon?], ...]. tabs: it switches screens, not a form
 * value. iconOnly: the label is only read out. fill: as wide as its place. */
export function Segmented({ options, value, onChange, label, tabs = false, iconOnly = false, fill = !tabs, className }) {
    const at = options.findIndex(([key]) => key === value);
    // Left and right arrow keys move the choice, as in any set of radio buttons
    const onKey = (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = (Math.max(at, 0) + step + options.length) % options.length;
        onChange(options[next][0]);
        e.currentTarget.querySelectorAll('button')[next]?.focus();
    };
    return (
        <div role={tabs ? 'tablist' : 'radiogroup'} aria-label={label} onKeyDown={onKey}
            className={cn('relative grid grid-flow-col auto-cols-fr p-1 rounded-xl bg-primary-soft select-none flex-shrink-0', !fill && 'w-fit', className)}>
            <span aria-hidden="true" className={cn('slide-pill absolute inset-y-1 left-1 rounded-lg bg-primary', at < 0 && 'opacity-0')}
                style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${Math.max(at, 0) * 100}%)` }} />
            {options.map(([key, text, Icon], i) => {
                const on = i === at;
                return (
                    <button key={String(key)} type="button" role={tabs ? 'tab' : 'radio'} aria-checked={tabs ? undefined : on} aria-selected={tabs ? on : undefined}
                        aria-label={iconOnly ? text : undefined} title={iconOnly ? text : undefined}
                        tabIndex={on || (at < 0 && i === 0) ? 0 : -1} onClick={() => { if (!on) onChange(key); }}
                        className={cn('relative z-10 h-8 rounded-lg text-[13px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors duration-200',
                            iconOnly ? 'w-9' : 'px-3.5', on ? 'text-primary-foreground' : 'text-ink-2 hover:text-foreground active:text-foreground')}>
                        {Icon && <Icon size={iconOnly ? 17 : 15} aria-hidden="true" />}{!iconOnly && text}
                    </button>
                );
            })}
        </div>
    );
}

export function ModeToggle({ value, onChange }) {
    return <Segmented label="Cash or GPay" options={[['cash', 'Cash'], ['gpay', 'GPay']]} value={value} onChange={onChange} />;
}

/** Rupee input; the value given back is the text, convert with toPaise. */
export function AmountInput({ value, onChange, placeholder = '0', className, ...props }) {
    const wrong = Number.isNaN(toPaise(value)); // e.g. 12.3.4
    return (
        <div className="relative w-full">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">₹</span>
            <Input
                inputMode="decimal"
                value={value}
                onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder={placeholder}
                aria-invalid={wrong || undefined}
                className={cn('pl-7 tabular-nums', className)}
                {...props}
            />
        </div>
    );
}

/** A field-like button that opens a picker: shows the chosen name (and a
 * hint such as the balance on the right) or the placeholder. */
export function ChooseButton({ value, hint, placeholder = 'Choose', onClick }) {
    return (
        <button type="button" onClick={onClick} className={cn(fieldLook, 'text-left flex justify-between items-center gap-2')}>
            {value ? <span className="font-medium truncate">{value}</span> : <span className="text-placeholder">{placeholder}</span>}
            {value && hint && <span className="text-sm text-muted-foreground tabular-nums flex-shrink-0">{hint}</span>}
        </button>
    );
}

/** Pill search field: × clears it (Esc too), the phone keyboard shows a Search key that closes it. */
export function SearchBox({ value, onChange, placeholder = 'Search', autoFocus }) {
    const ref = useRef(null);
    const clear = () => { onChange(''); ref.current?.focus(); };
    return (
        <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 lg:left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input ref={ref} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
                value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && value) { e.preventDefault(); e.stopPropagation(); onChange(''); }
                    else if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className="pl-10 pr-11 rounded-full border-border" />
            {value && (
                <button type="button" aria-label="Clear search" onClick={clear}
                    className="fade-in absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-muted text-ink-2 flex items-center justify-center hover:text-foreground active:bg-primary-soft">
                    <X size={15} />
                </button>
            )}
        </div>
    );
}

/** Round filter button. Chosen = filled with the main colour, as everywhere. */
export function Chip({ active, onClick, children, className }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={!!active}
            className={cn(
                'pressable px-3.5 h-8 flex-shrink-0 rounded-full text-[13px] font-medium border whitespace-nowrap select-none',
                active ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-ink-2 border-border hover:bg-muted hover:text-foreground active:bg-muted',
                className,
            )}
        >
            {children}
        </button>
    );
}

/** Filter chips on one line. When not all of them fit, the line slides sideways,
 * fades at the side where more are waiting, and brings the chosen one into view.
 * A computer has the room for a second line instead. at: which one is chosen. */
export function ChipRow({ at, label, className, children }) {
    const box = useRef(null);
    const moved = useRef(false);

    // Where more is waiting: again after every change, as chips can come later
    const edges = () => {
        const el = box.current;
        el.toggleAttribute('data-before', el.scrollLeft > 4);
        el.toggleAttribute('data-after', el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    useLayoutEffect(edges);
    useLayoutEffect(() => {
        const watch = new ResizeObserver(edges);
        watch.observe(box.current);
        return () => watch.disconnect();
    }, []);

    useLayoutEffect(() => {
        const el = box.current;
        const on = el.querySelector('[aria-pressed="true"]');
        const smooth = moved.current && !lessMotion();
        moved.current = true;
        if (on && el.scrollWidth > el.clientWidth) {
            el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
        }
    }, [at]);

    return <div ref={box} role="group" aria-label={label} onScroll={edges} className={cn('chip-row relative flex gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible -my-1 py-1', className)}>{children}</div>;
}

/** A filter that is on, shown under the search box; a tap takes it off. */
export function FilterPill({ label, onClear }) {
    return (
        <button type="button" onClick={onClear} aria-label={`Remove ${label}`}
            className="pressable inline-flex items-center gap-1 h-7 pl-3 pr-2 flex-shrink-0 rounded-full bg-primary-soft text-[13px] font-medium whitespace-nowrap hover:bg-primary-soft/70 active:bg-primary-soft/70">
            {label} <X size={14} className="text-muted-foreground" aria-hidden="true" />
        </button>
    );
}

/** Quantity with small − and + buttons; the number can also be typed.
 * `value` is text (as typed). `max` stops + (e.g. pieces in stock).
 * `onBelowMin`: what − does at 1 (e.g. untick); without it − stops at 1. */
export function QtyStepper({ value, onChange, max, onBelowMin, className }) {
    const n = Number(value) || 0;
    const btn = 'pressable w-8 h-8 flex-shrink-0 rounded-full border border-input bg-card flex items-center justify-center text-foreground hover:bg-muted active:bg-muted disabled:opacity-35';
    return (
        <div className={cn('flex items-center gap-1', className)} onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="One less" className={btn} disabled={n <= 1 && !onBelowMin}
                onClick={() => (n <= 1 ? onBelowMin?.() : onChange(String(n - 1)))}><Minus size={14} /></button>
            <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" aria-label="Quantity"
                className={cn(fieldLook, 'w-10 h-8 px-0 rounded-lg text-center font-medium tabular-nums')} />
            <button type="button" aria-label="One more" className={btn} disabled={max != null && n >= max}
                onClick={() => onChange(String(n + 1))}><Plus size={14} /></button>
        </div>
    );
}
