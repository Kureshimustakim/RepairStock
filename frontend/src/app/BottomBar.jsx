import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** Phone bottom bar: five equal slots (tab, tab, +, tab, tab) on a coffee
 * gradient. A light pill slides to the open tab; the + opens the quick
 * actions, which fan out above it. Animations live in index.css (dock-*). */
export default function BottomBar({ tabs, activeHref, quickActions, open, setOpen, onPick }) {
    const slots = [tabs[0], tabs[1], null, tabs[2], tabs[3]];
    const activeSlot = slots.findIndex((t) => t && t.href === activeHref);

    return (
        <>
            {open && <div className="fade-in lg:hidden fixed inset-0 z-40 bg-[#2D1E17]/35 backdrop-blur-[3px]" onClick={() => setOpen(false)} />}
            <div className="kb-hide lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] inset-x-3 z-50 max-w-md mx-auto">
                {open && (
                    // A "mountain": each button a step wider than the one above, centred over the +
                    <div className="absolute left-1/2 bottom-full -translate-x-1/2 mb-9 flex flex-col items-center gap-2.5">
                        {quickActions.map(({ name, href, Icon }, i) => (
                            <button key={href} onClick={() => onPick(href)}
                                style={{ animationDelay: `${(quickActions.length - 1 - i) * 40}ms`, width: 150 + i * 22 }}
                                className="dock-fan pressable flex items-center justify-center gap-2.5 pl-2 pr-4 h-11 rounded-full bg-card shadow-lg border border-border text-sm font-semibold whitespace-nowrap">
                                <span className="w-8 h-8 rounded-full dock-gradient text-[#EADDD3] flex items-center justify-center"><Icon size={16} /></span>
                                {name}
                            </button>
                        ))}
                    </div>
                )}

                <nav aria-label="Main" className="dock-gradient relative grid grid-cols-5 h-[68px] px-1.5 rounded-[26px]">
                    {/* The light pill behind the open tab; slides between slots */}
                    <span aria-hidden="true"
                        className={cn('dock-pill absolute top-2 bottom-2 rounded-[20px] bg-[#EADDD3]', activeSlot < 0 && 'opacity-0')}
                        style={{ left: `calc(0.375rem + ${Math.max(activeSlot, 0)} * (100% - 0.75rem) / 5 + 4px)`, width: 'calc((100% - 0.75rem) / 5 - 8px)' }} />

                    {slots.map((tab, i) => {
                        if (!tab) {
                            return (
                                <div key="plus" className="relative flex justify-center">
                                    <button aria-label={open ? 'Close quick actions' : 'Quick actions'} aria-expanded={open} onClick={() => setOpen((v) => !v)}
                                        className="dock-fab absolute -top-5 w-[58px] h-[58px] rounded-full flex items-center justify-center text-[#F7F2EE] ring-4 ring-background active:scale-90 transition-transform">
                                        <Plus size={26} strokeWidth={2.5} className={cn('transition-transform duration-300 ease-out', open && 'rotate-[135deg]')} />
                                    </button>
                                </div>
                            );
                        }
                        const on = i === activeSlot;
                        const { name, href, Icon } = tab;
                        return (
                            <Link key={href} to={href} replace aria-current={on ? 'page' : undefined}
                                className={cn('relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-0 active:scale-90 transition-[transform,color] duration-200',
                                    on ? 'text-[#523F31]' : 'text-[#EADDD3]/75 hover:text-[#EADDD3]')}>
                                {/* key: replay the pop each time this tab opens */}
                                <Icon key={on ? 'on' : 'off'} size={22} strokeWidth={on ? 2.4 : 2} className={on ? 'dock-pop' : ''} />
                                <span className={cn('text-[11px] leading-tight truncate max-w-full px-1', on ? 'font-bold' : 'font-medium')}>{name}</span>
                            </Link>
                        );
                    })}
                </nav>
            </div>
        </>
    );
}
