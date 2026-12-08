import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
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

export function Empty({ text, children }) {
    return (
        <div className="fade-in text-center py-10 text-muted-foreground text-sm">
            <p>{text}</p>
            {children && <div className="mt-3">{children}</div>}
        </div>
    );
}
