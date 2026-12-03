import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Search } from 'lucide-react';
import { Input } from './ui/input';
import { cn } from '../lib/utils';
import { rupee } from '../lib/format';
import { goBack } from '../lib/backNav';

export function PageHeader({ title, subtitle, back, actions }) {
    const navigate = useNavigate();
    const location = useLocation();
    return (
        <div className="flex items-start justify-between gap-3 mb-5">
            <div className="flex items-start gap-2 min-w-0">
                {back && (
                    <button
                        aria-label="Back"
                        onClick={() => (typeof back === 'string' ? navigate(back, { replace: true }) : goBack(navigate, location.pathname))}
                        className="mt-0.5 -ml-1 w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted flex-shrink-0"
                    >
                        <ArrowLeft size={20} />
                    </button>
                )}
                <div className="min-w-0">
                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground truncate">{title}</h1>
                    {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
                </div>
            </div>
            {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
        </div>
    );
}

export function Card({ title, action, children, className }) {
    return (
        <section className={cn('bg-card border border-border rounded-2xl p-4', className)}>
            {(title || action) && (
                <div className="flex items-center justify-between mb-3">
                    {title && <h2 className="font-bold text-foreground">{title}</h2>}
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

export function Money({ value, className, colored }) {
    const color = colored ? (value > 0 ? 'text-red-600 dark:text-red-400' : value < 0 ? 'text-green-600 dark:text-green-400' : '') : '';
    return <span className={cn('tabular-nums font-semibold', color, className)}>{rupee(value)}</span>;
}

export function Loading({ text = 'Loading...' }) {
    return (
        <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" /> {text}
        </div>
    );
}

export function Empty({ text, children }) {
    return (
        <div className="text-center py-10 text-muted-foreground text-sm">
            <p>{text}</p>
            {children && <div className="mt-3">{children}</div>}
        </div>
    );
}

export function Field({ label, hint, children, className }) {
    return (
        <label className={cn('block space-y-1.5', className)}>
            <span className="text-sm font-semibold text-foreground">{label}</span>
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
                        'h-11 rounded-xl border text-sm font-semibold transition-colors',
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
                className="pl-7 h-11 text-base"
                {...props}
            />
        </div>
    );
}

export function SearchBox({ value, onChange, placeholder = 'Search', autoFocus }) {
    return (
        <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9 h-11" autoFocus={autoFocus} />
        </div>
    );
}

export function useDebounced(value, ms = 250) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

export function Chip({ active, onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'px-3 h-8 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors',
                active ? 'bg-foreground text-background border-foreground' : 'bg-card text-muted-foreground border-border hover:bg-muted',
            )}
        >
            {children}
        </button>
    );
}

export function Row({ children, onClick, className }) {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag onClick={onClick} className={cn('w-full text-left flex items-center justify-between gap-3 py-3 border-b border-border last:border-0', onClick && 'hover:bg-muted/50 -mx-2 px-2 rounded-lg', className)}>
            {children}
        </Tag>
    );
}

export const selectClass = 'h-11 w-full rounded-md border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-ring';
