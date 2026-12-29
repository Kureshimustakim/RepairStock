import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, ShoppingCart } from 'lucide-react';
import { get } from '@/shared/api/client';
import { CountUp } from '@/shared/components';
import { rupee, todayISO } from '@/shared/lib/format';
import { useBillTotals } from '@/features/bills/api';
import { cn } from '@/shared/lib/utils';

/** Today's sales on Home: how many and how much (cancelled ones left out), the
 * latest few, See all (the Sales page set to today) and + New sale.
 * `rows`: how many of the latest sales to list. */
export default function TodaySales({ rows = 3, className }) {
    const day = todayISO();
    const filters = { q: '', date_from: day, date_to: day, status: 'active' };
    const { data: totals } = useBillTotals('sale', filters);
    const { data: latest, isError } = useQuery({
        queryKey: ['/sales', 'today', day, rows],
        queryFn: () => get('/sales', { ...filters, limit: rows }),
    });
    const count = totals?.count ?? 0;

    return (
        <section className={cn('item-in bg-card border border-border rounded-2xl p-4 lg:p-5 flex flex-col', className)}>
            <div className="flex items-center justify-between gap-3 mb-2">
                <h2 className="text-[15px] lg:text-base font-semibold flex items-center gap-2">
                    <ShoppingCart size={18} className="text-ink-2" aria-hidden="true" /> Today's sales
                </h2>
                <Link to={`/bills?from=${day}&to=${day}`}
                    className="-my-2 -mr-2 h-9 px-2 rounded-lg text-[13px] font-medium text-primary inline-flex items-center gap-0.5 hover:bg-primary-soft">
                    See all <ChevronRight size={15} aria-hidden="true" />
                </Link>
            </div>

            <p className="text-[22px] leading-7 font-semibold tabular-nums">
                {totals ? <CountUp value={totals.total} format={rupee} step={100} /> : <span className="text-muted-foreground">…</span>}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{count} {count === 1 ? 'sale' : 'sales'}</span>
            </p>

            <div className="mt-2 divide-y divide-border">
                {(latest || []).map((s) => (
                    <Link key={s.id} to={`/sales/${s.id}`} className="flex justify-between items-center gap-3 py-2 text-sm hover:text-primary">
                        <span className="truncate"><span className="text-muted-foreground">#{s.bill_no}</span> {s.retailer_name}</span>
                        <span className="tabular-nums font-medium flex-shrink-0">{rupee(s.total)}</span>
                    </Link>
                ))}
                {latest && latest.length === 0 && <p className="py-2 text-sm text-muted-foreground">No sales yet today.</p>}
                {isError && !latest && <p className="py-2 text-sm text-muted-foreground">Could not load today's sales.</p>}
            </div>

            <Link to="/sales/new"
                className="pressable mt-3 h-9 rounded-xl border border-border text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-muted">
                <Plus size={16} aria-hidden="true" /> New sale
            </Link>
        </section>
    );
}
