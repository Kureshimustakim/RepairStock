import { useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, CloudOff, Inbox, Menu, RotateCw } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { STATUS_DOT, STATUS_LABEL, STATUS_STYLE } from '@/shared/lib/format';
import { useArrival } from '@/shared/lib/motion';
import { goBack } from '@/shared/native/backNav';
import { useOpenMenu } from '@/shared/hooks/useOpenMenu';
import { Button } from '@/shared/ui/button';

/** The one header of a screen: back arrow (detail screens) or the page menu
 * button (phone, main screens), title, subtitle and actions on the right.
 * back: true, or the page to go to when this one was opened directly. On a
 * phone the header with the arrow stays at the top while the page scrolls. */
export function PageHeader({ title, subtitle, back, actions }) {
    const navigate = useNavigate();
    const location = useLocation();
    const openMenu = useOpenMenu();
    return (
        <div className={cn('flex items-center justify-between gap-3 mb-4 min-h-10', back && 'max-lg:stick-top max-lg:-mx-4 max-lg:-mt-4 max-lg:mb-2 max-lg:px-4 max-lg:pt-3 max-lg:pb-2')}>
            <div className="flex items-center gap-1.5 min-w-0">
                {back && (
                    <button
                        aria-label="Back"
                        onClick={() => goBack(navigate, location.pathname, typeof back === 'string' ? back : undefined)}
                        className="pressable -ml-2 w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted active:bg-muted flex-shrink-0"
                    >
                        <ArrowLeft size={20} />
                    </button>
                )}
                <div className="min-w-0">
                    <h1 className="text-xl lg:text-2xl font-semibold tracking-[-0.015em] text-foreground truncate leading-tight">{title}</h1>
                    {subtitle && <p className="text-[13px] text-muted-foreground mt-0.5 truncate">{subtitle}</p>}
                </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                {actions}
                {!back && openMenu && <MenuButton onClick={openMenu} />}
            </div>
        </div>
    );
}

/** The RepairStock mark: a champagne triangle in a midnight circle. */
export function BrandMark({ className }) {
    return (
        <span aria-hidden="true" className={cn('w-9 h-9 rounded-full bg-hero ring-1 ring-inset ring-white/10 flex items-center justify-center flex-shrink-0', className)}>
            <svg width="46%" height="46%" viewBox="0 0 32 32"><polygon points="16,4 28,27 4,27" className="fill-brand" /></svg>
        </span>
    );
}

/** Saved: a green circle whose tick draws itself. */
export function SavedMark({ className }) {
    return (
        <span aria-hidden="true" className={cn('saved-mark w-11 h-11 rounded-full bg-success-soft text-success flex items-center justify-center flex-shrink-0', className)}>
            <svg viewBox="0 0 24 24" className="w-[55%] h-[55%]" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
            </svg>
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
            className="lg:hidden pressable w-9 h-9 -mr-1.5 flex items-center justify-center rounded-full text-ink-2 hover:bg-muted active:bg-muted">
            <Menu size={21} />
        </button>
    );
}

/** hero: the midnight card, for the one big number of a screen. */
export function Card({ title, action, hero = false, children, className }) {
    return (
        <section className={cn('item-in rounded-2xl p-4 lg:p-5', hero ? 'surface-hero' : 'bg-card border border-border', className)}>
            {(title || action) && (
                <div className="flex items-center justify-between gap-3 mb-3">
                    {title && <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>}
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

/** Small text button in the corner of a card: "See all", "Details". */
export const cardAction = 'pressable -my-2 -mr-2 h-9 px-2.5 rounded-lg text-[13px] font-medium text-brand-ink inline-flex items-center gap-1 hover:bg-brand-soft active:bg-brand-soft';

export function CardLink({ to, children }) {
    return <Link to={to} className={cardAction}>{children} <ChevronRight size={15} aria-hidden="true" /></Link>;
}

/** Small pill label (DESIGN.md badges). tone: neutral, success, warning, danger. */
const BADGE_TONE = {
    neutral: 'bg-primary-soft text-ink-2',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-destructive-soft text-destructive',
};
export function Badge({ tone = 'neutral', className, children }) {
    return (
        <span className={cn('inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-xs font-semibold whitespace-nowrap', BADGE_TONE[tone], className)}>
            {children}
        </span>
    );
}

/** A repair's status: its colour, a dot and the word. */
export function StatusBadge({ status, label = STATUS_LABEL[status] || status, className }) {
    return (
        <Badge className={cn('flex-shrink-0 transition-colors duration-300', STATUS_STYLE[status], className)}>
            <span aria-hidden="true" className={cn('w-1.5 h-1.5 rounded-full transition-colors duration-300', STATUS_DOT[status])} />
            {label}
        </Badge>
    );
}

/** Stock level for a low part: "0 Out" (none left) or "3 Low", a word as well as a colour. */
export function StockLevel({ count, className }) {
    return count === 0
        ? <Badge tone="danger" className={cn('tabular-nums', className)}>0 Out</Badge>
        : <Badge tone="warning" className={cn('tabular-nums', className)}>{count} Low</Badge>;
}

/** Round soft champagne circle with an icon: settings rows, empty screens. */
export function IconCircle({ icon: Icon, size = 18, className }) {
    return (
        <span aria-hidden="true" className={cn('w-9 h-9 rounded-full bg-brand-soft text-brand-ink flex items-center justify-center flex-shrink-0', className)}>
            <Icon size={size} strokeWidth={1.9} />
        </span>
    );
}

/** In place of a screen or card whose data could not be loaded: says so and offers Retry. */
export function LoadError({ onRetry, text = "Couldn't load this." }) {
    return (
        <div role="alert" className="fade-in flex flex-col items-center text-center py-10 px-4">
            <IconCircle icon={CloudOff} size={24} className="w-14 h-14 mb-3 bg-destructive-soft text-destructive" />
            <p className="text-[15px] font-medium">{text}</p>
            <p className="text-sm text-muted-foreground mt-0.5">Check the internet and try again.</p>
            {onRetry && <Button variant="outline" className="mt-4" onClick={() => onRetry()}><RotateCw aria-hidden="true" /> Retry</Button>}
        </div>
    );
}

/** Grey rows in the shape of a list while data loads; children: another shape. */
export function Loading({ text = 'Loading...', rows = 4, className, children }) {
    const box = useRef(null);
    useArrival(box);
    return (
        <div ref={box} role="status" aria-live="polite" className={cn('loading-late', !children && 'space-y-2.5 py-2', className)}>
            <span className="sr-only">{text}</span>
            {children || Array.from({ length: rows }, (_, i) => (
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
export function Empty({ text, icon = Inbox, children }) {
    return (
        <div className="fade-in flex flex-col items-center text-center py-12 px-4">
            <IconCircle icon={icon} size={27} className="w-16 h-16 mb-3" />
            <p className="text-sm text-muted-foreground max-w-xs">{text}</p>
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}

/** Round badge with a name's initials (or an icon). */
export function Avatar({ name = '', icon: Icon, className }) {
    const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    return (
        <span aria-hidden="true" className={cn(!/\bw-\d/.test(className || '') && 'w-9 h-9 text-xs lg:w-10 lg:h-10 lg:text-sm', 'rounded-full bg-primary-soft text-ink-2 font-semibold flex items-center justify-center flex-shrink-0', className)}>
            {Icon ? <Icon size={18} /> : letters}
        </span>
    );
}

/** Search and filters that stay at the top while the list scrolls. It brings its own
 * space above and below (so no margins of the page around it). On a computer it is
 * 60px high: tables under it stop there (--head-top). */
export function StickyTop({ children, className }) {
    return (
        <div className={cn('stick-top -mx-4 px-4 !-mt-2 pt-2 !-mb-3 pb-3 lg:-mx-8 lg:px-8', className)}>
            {children}
        </div>
    );
}

/** Keeps the Save button in reach at the bottom of long forms, on a solid
 * fade so the fields never show through. In a card; `onPage` when it sits
 * outside one, `inPopup` in a dialog. */
export function SaveBar({ children, onPage = false, inPopup = false, className }) {
    return (
        <div className={cn('kb-follow sticky bottom-0 z-20 pt-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-80% to-transparent',
            // In a dialog: as wide as it is and down to its edge, so it takes back the space around the form
            inPopup ? '-mx-5 px-5 -bottom-[calc(1.25rem+env(safe-area-inset-bottom))] -mb-[calc(1.25rem+env(safe-area-inset-bottom))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 sm:-bottom-6 sm:-mb-6 sm:pb-6 from-popover'
                : onPage ? '-mx-4 px-4 from-background' : '-mx-3.5 px-3.5 lg:-mx-4 lg:px-4 from-card', className)}>
            {children}
        </div>
    );
}
