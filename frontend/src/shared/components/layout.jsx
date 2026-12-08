import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Inbox } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { goBack } from '@/shared/lib/backNav';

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
                        className="pressable mt-0.5 -ml-1 w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted flex-shrink-0"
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
        <section className={cn('item-in bg-card border border-border rounded-2xl p-4', className)}>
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

export function Row({ children, onClick, className }) {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag onClick={onClick} className={cn('w-full text-left flex items-center justify-between gap-3 py-3 border-b border-border last:border-0', onClick && 'hover:bg-muted/50 active:bg-muted transition-colors -mx-2 px-2 rounded-lg', className)}>
            {children}
        </Tag>
    );
}

/** Grey shimmering rows in the shape of a list while data loads. */
export function Loading({ text = 'Loading...', rows = 4 }) {
    return (
        <div role="status" aria-live="polite" className="space-y-2.5 py-2 fade-in">
            <span className="sr-only">{text}</span>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-1 py-2">
                    <div className="skeleton w-10 h-10 rounded-full flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="skeleton h-3.5" style={{ width: `${70 - i * 9}%` }} />
                        <div className="skeleton h-3 w-1/3" />
                    </div>
                </div>
            ))}
        </div>
    );
}

/** Friendly empty screen: an icon, a line of text and an optional button. */
export function Empty({ text, icon: Icon = Inbox, children }) {
    return (
        <div className="fade-in flex flex-col items-center text-center py-12 px-4">
            <span className="w-16 h-16 rounded-full bg-secondary text-primary flex items-center justify-center mb-3">
                <Icon size={28} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="text-sm text-muted-foreground max-w-xs">{text}</p>
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}

/** Round badge with a name's initials (or an icon). */
export function Avatar({ name = '', icon: Icon, className }) {
    const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    return (
        <span aria-hidden="true" className={cn('w-10 h-10 rounded-full bg-secondary text-primary font-bold text-sm flex items-center justify-center flex-shrink-0', className)}>
            {Icon ? <Icon size={18} /> : letters}
        </span>
    );
}

/** Search and filters that stay at the top while the list scrolls. */
export function StickyTop({ children, className }) {
    return (
        <div className={cn('sticky top-0 z-20 -mx-4 px-4 pt-2 pb-3 bg-background/90 backdrop-blur-md lg:-mx-8 lg:px-8', className)}>
            {children}
        </div>
    );
}

/** Keeps the Save button in reach at the bottom of long forms, on a solid
 * fade so the fields never show through. `onPage` when it sits outside a card. */
export function SaveBar({ children, onPage = false, className }) {
    return (
        <div className={cn('kb-follow sticky bottom-0 z-20 -mx-4 px-4 pt-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-80% to-transparent [&_button:disabled]:opacity-100 [&_button:disabled]:bg-muted [&_button:disabled]:text-muted-foreground [&_button:disabled]:shadow-none',
            onPage ? 'from-background' : 'from-card', className)}>
            {children}
        </div>
    );
}
