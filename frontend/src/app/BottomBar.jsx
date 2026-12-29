import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { usePresence } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

/** Phone bottom bar: a midnight pill with the four tabs, a light pill behind the
 * open tab that slides from tab to tab, and a separate champagne + on the right
 * that opens the quick actions above it. On screens that are not a tab nothing
 * is lit (the screen's title says where you are). */
export default function BottomBar({ tabs, activeHref, quickActions, open, setOpen, onPick }) {
    const active = tabs.findIndex((t) => t.href === activeHref);
    const shade = usePresence(open, 160);
    const fan = usePresence(open, 140);

    return (
        <>
            {shade.here && <div ref={shade.ref} className="shade lg:hidden fixed inset-0 z-40 bg-overlay" onClick={() => setOpen(false)} />}
            <div className="dock-in kb-hide lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] inset-x-3 z-50 max-w-md mx-auto flex items-center gap-2">
                {fan.here && (
                    // Quick actions, right-aligned above the + button
                    <div ref={fan.ref} className="fan absolute right-0 bottom-full mb-3 flex flex-col items-end gap-2">
                        {quickActions.map(({ name, href, Icon }, i) => (
                            <button key={href} onClick={() => onPick(href)}
                                style={{ '--i': quickActions.length - 1 - i }}
                                className="flex items-center gap-2 pl-3.5 pr-1.5 h-10 rounded-full bg-popover shadow-float text-sm font-medium whitespace-nowrap">
                                {name}
                                <span className="w-7 h-7 rounded-full bg-hero text-brand flex items-center justify-center"><Icon size={15} /></span>
                            </button>
                        ))}
                    </div>
                )}

                <nav aria-label="Main" className="surface-dock relative flex-1 grid grid-cols-4 h-[60px] p-1.5 rounded-full">
                    {/* The pill behind the open tab; slides when the tab changes */}
                    <span aria-hidden="true"
                        className={cn('slide-pill absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-white/[0.13]', active < 0 && 'opacity-0')}
                        style={{ width: 'calc((100% - 12px) / 4)', transform: `translateX(${Math.max(active, 0) * 100}%)` }} />
                    {tabs.map(({ name, href, Icon }, i) => {
                        const on = i === active;
                        return (
                            <Link key={href} to={href} replace aria-current={on ? 'page' : undefined} onClick={() => setOpen(false)}
                                className={cn('relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-0 rounded-full transition-colors duration-200 active:scale-95',
                                    on ? 'text-brand' : 'text-white/75 hover:text-white')}>
                                <Icon size={20} strokeWidth={on ? 2.2 : 1.9} />
                                <span className={cn('text-[11px] leading-tight truncate max-w-full px-1', on ? 'font-semibold' : 'font-normal')}>{name}</span>
                            </Link>
                        );
                    })}
                </nav>

                <button type="button" aria-label={open ? 'Close quick actions' : 'Quick actions'} aria-expanded={open} onClick={() => setOpen((v) => !v)}
                    className="pressable flex-shrink-0 w-[60px] h-[60px] rounded-full bg-brand text-brand-foreground shadow-[0_14px_30px_-12px_hsl(223_60%_6%/0.6)] flex items-center justify-center">
                    <Plus size={26} strokeWidth={2.2} className={cn('transition-transform duration-200', open && 'rotate-45')} />
                </button>
            </div>
        </>
    );
}
