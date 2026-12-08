import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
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

export function Row({ children, onClick, className }) {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag onClick={onClick} className={cn('w-full text-left flex items-center justify-between gap-3 py-3 border-b border-border last:border-0', onClick && 'hover:bg-muted/50 -mx-2 px-2 rounded-lg', className)}>
            {children}
        </Tag>
    );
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
