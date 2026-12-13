import { Link } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** Phone bottom bar: five equal slots (tab, tab, New, tab, tab) on a black bar.
 * A curved notch slides to the open tab and its icon floats up in a white
 * circle. "New" opens the quick actions: the notch moves to the middle and the
 * circle becomes a close button. On screens that are not a tab the bar stays
 * flat (the screen's title says where you are). Animations: index.css (dock-*). */
export default function BottomBar({ tabs, activeHref, quickActions, open, setOpen, onPick }) {
    const slots = [tabs[0], tabs[1], null, tabs[2], tabs[3]];
    const activeSlot = slots.findIndex((t) => t && t.href === activeHref);
    const notch = open ? 2 : activeSlot; // which slot the notch and circle sit over (-1: none)
    const active = notch >= 0 ? slots[notch] : null;
    const FloatIcon = open ? X : active?.Icon;

    return (
        <>
            {open && <div className="fade-in lg:hidden fixed inset-0 z-40 bg-black/35 backdrop-blur-[3px]" onClick={() => setOpen(false)} />}
            <div className="kb-hide lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] inset-x-3 z-50 max-w-md mx-auto">
                {open && (
                    // Each button fits its text; in this order they get wider going down (a "mountain"), centred over the circle
                    <div className="absolute left-1/2 bottom-full -translate-x-1/2 mb-12 flex flex-col items-center gap-2">
                        {quickActions.map(({ name, href, Icon }, i) => (
                            <button key={href} onClick={() => onPick(href)}
                                style={{ animationDelay: `${(quickActions.length - 1 - i) * 25}ms` }}
                                className="dock-fan pressable flex items-center gap-2 pl-1.5 pr-3.5 h-10 rounded-full bg-card shadow-lg border border-border text-sm font-medium whitespace-nowrap">
                                <span className="w-7 h-7 rounded-full dock-gradient text-white flex items-center justify-center"><Icon size={16} /></span>
                                {name}
                            </button>
                        ))}
                    </div>
                )}

                {/* --notch-x is shared by the cut-out and the circle, so both glide together */}
                <div className="dock-track relative" style={{ '--notch-x': `${(Math.max(notch, 0) * 20) + 10}%` }}>
                    <div className="dock-shadow">
                        <nav aria-label="Main" className={cn('dock-gradient grid grid-cols-5 h-[66px] rounded-[26px]', notch >= 0 && 'dock-notch')}>
                            {slots.map((tab, i) => {
                                const on = i === notch;
                                if (!tab) {
                                    return (
                                        <button key="new" aria-label={open ? 'Close quick actions' : 'Quick actions'} aria-expanded={open} onClick={() => setOpen((v) => !v)}
                                            className="relative flex flex-col items-center justify-end pb-2.5 gap-0.5 text-white/70 active:scale-90 transition-transform">
                                            <Plus size={22} strokeWidth={2.2} className={cn('dock-slot-icon', on && 'dock-slot-icon-up')} />
                                            <span className={cn('text-[11px] leading-tight', on ? 'font-semibold text-white' : 'font-normal')}>New</span>
                                        </button>
                                    );
                                }
                                const { name, href, Icon } = tab;
                                return (
                                    <Link key={href} to={href} replace aria-current={i === activeSlot ? 'page' : undefined} onClick={() => setOpen(false)}
                                        className={cn('relative flex flex-col items-center justify-end pb-2.5 gap-0.5 min-w-0 active:scale-90 transition-[transform,color] duration-200',
                                            on ? 'text-white' : 'text-white/70 hover:text-white')}>
                                        <Icon size={22} strokeWidth={2} className={cn('dock-slot-icon', on && 'dock-slot-icon-up')} />
                                        <span className={cn('text-[11px] leading-tight truncate max-w-full px-1', on ? 'font-semibold' : 'font-normal')}>{name}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    {/* The white circle floating in the notch, with the open tab's icon */}
                    {FloatIcon && (
                        <button type="button" tabIndex={open ? 0 : -1} aria-hidden={!open} aria-label={open ? 'Close quick actions' : undefined}
                            onClick={() => open && setOpen(false)}
                            className={cn('dock-float absolute -top-[30px] w-[52px] h-[52px] -ml-[26px] rounded-full bg-white text-[#111111] flex items-center justify-center', !open && 'pointer-events-none')}>
                            {/* key: the new icon fades in when the circle moves to another tab */}
                            <FloatIcon key={open ? 'close' : active.href} size={24} strokeWidth={2.4} className="dock-pop" />
                        </button>
                    )}
                </div>
            </div>
        </>
    );
}
