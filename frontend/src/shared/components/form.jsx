import { Minus, Plus, Search } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/lib/utils';

export function Field({ label, hint, children, className }) {
    return (
        <label className={cn('block space-y-1', className)}>
            <span className="text-[13px] font-medium text-muted-foreground lg:text-sm lg:text-foreground">{label}</span>
            {children}
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
        </label>
    );
}

export function ModeToggle({ value, onChange }) {
    return (
        <div className="grid grid-cols-2 gap-2">
            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => (
                <button
                    key={key}
                    type="button"
                    onClick={() => onChange(key)}
                    className={cn(
                        'h-10 rounded-xl border text-sm font-medium transition-colors',
                        value === key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:bg-muted',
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
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
            <Input
                inputMode="decimal"
                value={value}
                onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder={placeholder}
                className="pl-7 h-10 text-[15px]"
                {...props}
            />
        </div>
    );
}

export function SearchBox({ value, onChange, placeholder = 'Search', autoFocus }) {
    return (
        <div className="relative">
            <Search className="absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9 h-10 lg:rounded-full lg:pl-10 lg:border-border lg:bg-card lg:shadow-sm" autoFocus={autoFocus} />
        </div>
    );
}

export function Chip({ active, onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'px-3 h-8 rounded-full text-xs font-medium border whitespace-nowrap transition-colors',
                active ? 'bg-foreground text-background border-foreground' : 'bg-card text-muted-foreground border-border hover:bg-muted lg:border-transparent lg:shadow-sm lg:hover:text-foreground',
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
    const btn = 'pressable w-8 h-8 flex-shrink-0 rounded-full border border-border bg-white flex items-center justify-center text-foreground disabled:opacity-35';
    return (
        <div className={cn('flex items-center gap-1', className)} onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="One less" className={btn} disabled={n <= 1 && !onBelowMin}
                onClick={() => (n <= 1 ? onBelowMin?.() : onChange(String(n - 1)))}><Minus size={14} /></button>
            <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" aria-label="Quantity"
                className="w-10 h-8 rounded-lg border border-input bg-white text-center text-sm font-medium tabular-nums focus:outline-none focus:border-primary" />
            <button type="button" aria-label="One more" className={btn} disabled={max != null && n >= max}
                onClick={() => onChange(String(n + 1))}><Plus size={14} /></button>
        </div>
    );
}
