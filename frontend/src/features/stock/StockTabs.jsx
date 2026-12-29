import { useNavigate } from 'react-router-dom';
import { cn } from '@/shared/lib/utils';

const TABS = [['stock', 'Stock', '/stock'], ['damaged', 'Damaged', '/stock?tab=damaged'], ['prices', 'Prices', '/prices']];

/** Stock | Damaged | Prices: the three parts screens under the Stock tab of the bottom bar. */
export default function StockTabs({ active }) {
    const navigate = useNavigate();
    return (
        <div className="flex w-fit p-1 rounded-xl bg-muted text-sm font-medium flex-shrink-0" role="tablist" aria-label="Stock, damaged parts or prices">
            {TABS.map(([key, label, href]) => (
                <button key={key} role="tab" aria-selected={active === key} onClick={() => active !== key && navigate(href, { replace: true })}
                    className={cn('px-3.5 h-8 rounded-lg transition-colors', active === key ? 'bg-card text-foreground shadow-[0_1px_2px_rgba(22,24,29,0.08)]' : 'text-ink-2 hover:text-foreground')}>{label}</button>
            ))}
        </div>
    );
}
