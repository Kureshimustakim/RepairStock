import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { goBack } from '@/shared/native/backNav';

/** Phone floating bar: a frosted white pill with the four tabs, the open tab in
 * a grey pill that slides from tab to tab, and a separate round + on the right that
 * opens the Quick add page. On Quick add the + turns into × and goes back.
 * On screens that are not a tab there is no grey pill (the screen's title says where you are). */
export default function BottomBar({ tabs, activeHref }) {
    const active = tabs.findIndex((t) => t.href === activeHref);
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const onQuickAdd = pathname === '/quick-add';

    return (
        <div className="kb-hide lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] inset-x-3 z-50 max-w-md mx-auto flex items-center gap-2">
            <nav aria-label="Main" className="dock-glass relative flex-1 grid grid-cols-4 h-[60px] p-1.5 rounded-full">
                {/* The grey pill behind the open tab; slides when the tab changes */}
                <span aria-hidden="true"
                    className={cn('dock-pill absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-secondary', active < 0 && 'opacity-0')}
                    style={{ width: 'calc((100% - 12px) / 4)', transform: `translateX(${Math.max(active, 0) * 100}%)` }} />
                {tabs.map(({ name, href, Icon }, i) => {
                    const on = i === active;
                    return (
                        <Link key={href} to={href} replace aria-current={on ? 'page' : undefined}
                            className={cn('relative z-10 flex flex-col items-center justify-center gap-0.5 min-w-0 rounded-full transition-colors duration-200 active:scale-95',
                                on ? 'text-foreground' : 'text-ink-2 hover:text-foreground')}>
                            <Icon size={20} strokeWidth={on ? 2.4 : 1.8} />
                            <span className={cn('text-[11px] leading-tight truncate max-w-full px-1', on ? 'font-semibold' : 'font-normal')}>{name}</span>
                        </Link>
                    );
                })}
            </nav>

            <button type="button" aria-label={onQuickAdd ? 'Close quick add' : 'Quick add'}
                onClick={() => (onQuickAdd ? goBack(navigate, pathname) : navigate('/quick-add'))}
                className="dock-glass pressable flex-shrink-0 w-[60px] h-[60px] rounded-full text-foreground flex items-center justify-center">
                <Plus size={26} strokeWidth={2.2} aria-hidden="true" className={cn('transition-transform duration-200 [transition-timing-function:var(--ease-out-soft)]', onQuickAdd && 'rotate-45')} />
            </button>
        </div>
    );
}
