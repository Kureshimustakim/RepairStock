import { useRef } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { Input } from '@/shared/ui/input';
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

export function ModeToggle({ value, onChange }) {
    return (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Cash or GPay">
            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => (
                <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={value === key}
                    onClick={() => onChange(key)}
                    className={cn(
                        'h-11 lg:h-10 rounded-xl border text-sm font-medium transition-colors',
                        value === key ? 'bg-primary-soft text-primary border-primary' : 'bg-card border-input text-foreground hover:bg-muted',
                    )}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}

/** Rupee input; the value given back is the text, convert with toPaise. */
export function AmountInput({ value, onChange, placeholder = '0', ...props }) {
    return (
        <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">₹</span>
            <Input
                inputMode="decimal"
                value={value}
                onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder={placeholder}
                className="pl-7 tabular-nums"
                {...props}
            />
        </div>
    );
}

/** A field-like button that opens a picker: shows the chosen name (and a
 * hint such as the balance on the right) or the placeholder. */
export function ChooseButton({ value, hint, placeholder = 'Choose', onClick }) {
    return (
        <button type="button" onClick={onClick}
            className="w-full h-11 lg:h-10 px-3 text-left rounded-xl border border-input bg-card flex justify-between items-center gap-2 hover:border-primary/50 transition-colors">
            {value ? <span className="font-medium truncate">{value}</span> : <span className="text-[hsl(var(--placeholder))]">{placeholder}</span>}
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
                className="pl-10 pr-11 rounded-full border-border bg-card" />
            {value && (
                <button type="button" aria-label="Clear search" onClick={clear}
                    className="fade-in pressable absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-muted text-ink-2 flex items-center justify-center hover:text-foreground">
                    <X size={15} />
                </button>
            )}
        </div>
    );
}

export function Chip({ active, onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={!!active}
            className={cn(
                'px-3.5 h-9 lg:h-8 rounded-full text-[13px] font-medium border whitespace-nowrap transition-colors',
                active ? 'bg-primary-soft text-primary border-primary/40' : 'bg-card text-ink-2 border-border hover:bg-muted hover:text-foreground',
            )}
        >
            {children}
        </button>
    );
}


/** Quantity with small − and + buttons; the number can also be typed.
 * `value` is text (as typed). `max` stops + (e.g. pieces in stock).
 * `onBelowMin`: what − does at 1 (e.g. untick); without it − stops at 1. */
export function QtyStepper({ value, onChange, max, onBelowMin, className }) {
    const n = Number(value) || 0;
    const btn = 'pressable w-9 h-9 flex-shrink-0 rounded-full border border-input bg-card flex items-center justify-center text-foreground disabled:opacity-35';
    return (
        <div className={cn('flex items-center gap-1', className)} onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="One less" className={btn} disabled={n <= 1 && !onBelowMin}
                onClick={() => (n <= 1 ? onBelowMin?.() : onChange(String(n - 1)))}><Minus size={14} /></button>
            <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" aria-label="Quantity"
                className="w-11 h-9 rounded-xl border border-input bg-card text-center text-base lg:text-sm font-medium tabular-nums focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/15" />
            <button type="button" aria-label="One more" className={btn} disabled={max != null && n >= max}
                onClick={() => onChange(String(n + 1))}><Plus size={14} /></button>
        </div>
    );
}
