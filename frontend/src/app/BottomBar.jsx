import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** Phone bottom bar: a black pill with the four tabs, the open tab in a white
 * pill that slides from tab to tab, and a separate round + on the right that
 * opens the quick actions above it. On screens that are not a tab there is
 * no white pill (the screen's title says where you are). */
export default function BottomBar({ tabs, activeHref, quickActions, open, setOpen, onPick }) {
    const active = tabs.findIndex((t) => t.href === activeHref);

    return (
        <>
            {open && <div className="fade-in lg:hidden fixed inset-0 z-40 bg-black/35 backdrop-blur-[3px]" onClick={() => setOpen(false)} />}
            <div className="kb-hide lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] inset-x-3 z-50 max-w-md mx-auto flex items-center gap-2">
                {open && (
                    // Quick actions, right-aligned above the + button
                    <div className="absolute right-0 bottom-full mb-3 flex flex-col items-end gap-2">
                        {quickActions.map(({ name, href, Icon }, i) => (
                            <button key={href} onClick={() => onPick(href)}
                                style={{ animationDelay: `${(quickActions.length - 1 - i) * 25}ms` }}
                                className="dock-fan pressable flex items-center gap-2 pl-3.5 pr-1.5 h-10 rounded-full bg-card shadow-lg border border-border text-sm font-medium whitespace-nowrap">
                                {name}
                                <span className="w-7 h-7 rounded-full dock-gradient text-white flex items-center justify-center"><Icon size={15} /></span>
                            </button>
                        ))}
                    </div>
                )}

                <nav aria-label="Main" className="dock-gradient relative flex-1 grid grid-cols-4 h-[60px] p-1.5 rounded-full">
                    {/* The white pill behind the open tab; slides when the tab changes */}
                    <span aria-hidden="true"
                        className={cn('dock-pill absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-white', active < 0 && 'opacity-0')}
                        style={{ width: 'calc((100% - 12px) / 4)', transform: `translateX(${Math.max(active, 0) * 100}%)` }} />
                    {tabs.map(({ name, href, Icon }, i) => {
                        const on = i === active;
                        return (
                            <Link key={href} to={href} replace aria-current={on ? 'page' : undefined} onClick={() => setOpen(false)}
                                className={cn('relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-0 rounded-full transition-colors duration-200 active:scale-95',
                                    on ? 'text-[#111111]' : 'text-white/70 hover:text-white')}>
                                <Icon size={20} strokeWidth={on ? 2.2 : 1.9} />
                                <span className={cn('text-[11px] leading-tight truncate max-w-full px-1', on ? 'font-semibold' : 'font-normal')}>{name}</span>
                            </Link>
                        );
                    })}
                </nav>

                <button type="button" aria-label={open ? 'Close quick actions' : 'Quick actions'} aria-expanded={open} onClick={() => setOpen((v) => !v)}
                    className="dock-gradient pressable flex-shrink-0 w-[60px] h-[60px] rounded-full text-white flex items-center justify-center">
                    <Plus size={26} strokeWidth={2.2} className={cn('transition-transform duration-200', open && 'rotate-45')} />
                </button>
            </div>
        </>
    );
}
