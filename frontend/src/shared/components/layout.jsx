import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Inbox, Menu } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { goBack } from '@/shared/native/backNav';
import { useOpenMenu } from '@/shared/hooks/useOpenMenu';

/** The one header of a screen: back arrow (detail screens) or the page menu
 * button (phone, main screens), title, subtitle and actions on the right. */
export function PageHeader({ title, subtitle, back, actions }) {
    const navigate = useNavigate();
    const location = useLocation();
    const openMenu = useOpenMenu();
    return (
        <div className="flex items-center justify-between gap-3 mb-4 min-h-10">
            <div className="flex items-center gap-1.5 min-w-0">
                {back && (
                    <button
                        aria-label="Back"
                        onClick={() => (typeof back === 'string' ? navigate(back, { replace: true }) : goBack(navigate, location.pathname))}
                        className="pressable -ml-2 w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted flex-shrink-0"
                    >
                        <ArrowLeft size={20} />
                    </button>
                )}
                <div className="min-w-0">
                    <h1 className="text-xl lg:text-2xl font-semibold lg:font-bold tracking-tight text-foreground truncate leading-tight">{title}</h1>
                    {subtitle && <p className="text-xs lg:text-sm text-muted-foreground mt-0.5 truncate">{subtitle}</p>}
                </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                {actions}
                {!back && openMenu && <MenuButton onClick={openMenu} />}
            </div>
        </div>
    );
}

/** The RepairStock mark: white triangle in a black circle (as the app icon). */
export function BrandMark({ className }) {
    return (
        <span aria-hidden="true" className={cn('w-9 h-9 rounded-full bg-foreground flex items-center justify-center flex-shrink-0', className)}>
            <svg width="46%" height="46%" viewBox="0 0 32 32"><polygon points="16,4 28,27 4,27" fill="#fff" /></svg>
        </span>
    );
}

/** Phone: the RepairStock name with its mark, at the top of Home and the menu. */
export function BrandLine({ children }) {
    return (
        <div className="flex items-center gap-2">
            <BrandMark className="w-7 h-7" />
            <span className="text-[15px] font-bold tracking-tight">RepairStock</span>
            <span className="flex-1" />
            {children}
        </div>
    );
}

/** Phone only: opens the list of all pages. */
export function MenuButton({ onClick }) {
    return (
        <button aria-label="Menu" onClick={onClick}
            className="lg:hidden pressable w-9 h-9 -mr-1.5 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
            <Menu size={21} />
        </button>
    );
}

export function Card({ title, action, children, className }) {
    return (
        <section className={cn('item-in bg-card border border-border rounded-2xl p-3.5 lg:p-4', className)}>
            {(title || action) && (
                <div className="flex items-center justify-between mb-2.5 lg:mb-3">
                    {title && <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>}
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}


/** Grey shimmering rows in the shape of a list while data loads. */
export function Loading({ text = 'Loading...', rows = 4 }) {
    return (
        <div role="status" aria-live="polite" className="space-y-2.5 py-2 loading-late">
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
        <span aria-hidden="true" className={cn(!/\bw-\d/.test(className || '') && 'w-9 h-9 text-xs lg:w-10 lg:h-10 lg:text-sm', 'rounded-full bg-secondary text-primary font-semibold flex items-center justify-center flex-shrink-0', className)}>
            {Icon ? <Icon size={18} /> : letters}
        </span>
    );
}

/** Search and filters that stay at the top while the list scrolls. */
export function StickyTop({ children, className }) {
    return (
        <div className={cn('sticky top-0 z-20 -mx-4 px-4 pt-2 pb-3 bg-background lg:bg-background/90 lg:backdrop-blur-md lg:-mx-8 lg:px-8', className)}>
            {children}
        </div>
    );
}

/** Keeps the Save button in reach at the bottom of long forms, on a solid
 * fade so the fields never show through. `onPage` when it sits outside a card. */
export function SaveBar({ children, onPage = false, className }) {
    return (
        <div className={cn('kb-follow sticky bottom-0 z-20 pt-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-80% to-transparent [&_button:disabled]:opacity-100 [&_button:disabled]:bg-muted [&_button:disabled]:text-muted-foreground [&_button:disabled]:shadow-none',
            onPage ? '-mx-4 px-4 from-background' : '-mx-3.5 px-3.5 lg:-mx-4 lg:px-4 from-card', className)}>
            {children}
        </div>
    );
}
