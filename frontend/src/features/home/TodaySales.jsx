import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, ShoppingCart } from 'lucide-react';
import { get } from '@/shared/api/client';
import { Button } from '@/shared/ui/button';
import { Card, CardLink, CountUp } from '@/shared/components';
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
        <Card className={cn('flex flex-col', className)}
            title={<span className="lg:text-base flex items-center gap-2"><ShoppingCart size={18} className="text-brand-ink" aria-hidden="true" /> Today's sales</span>}
            action={<CardLink to={`/bills?from=${day}&to=${day}`}>See all</CardLink>}>
            <p className="-mt-1 text-[22px] leading-7 font-semibold tabular-nums">
                {totals ? <CountUp value={totals.total} format={rupee} step={100} /> : <span className="text-muted-foreground">…</span>}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{count} {count === 1 ? 'sale' : 'sales'}</span>
            </p>

            <div className="mt-2 divide-y divide-border">
                {(latest || []).map((s) => (
                    <Link key={s.id} to={`/sales/${s.id}`} className="flex justify-between items-center gap-3 h-10 text-sm transition-opacity hover:opacity-70 active:opacity-60">
                        <span className="truncate"><span className="text-muted-foreground">#{s.bill_no}</span> {s.retailer_name}</span>
                        <span className="tabular-nums font-medium flex-shrink-0">{rupee(s.total)}</span>
                    </Link>
                ))}
                {latest && latest.length === 0 && <p className="py-2 text-sm text-muted-foreground">No sales yet today.</p>}
                {isError && !latest && <p className="py-2 text-sm text-muted-foreground">Could not load today's sales.</p>}
            </div>

            <div className="mt-auto pt-3">
                <Button variant="outline" className="w-full" asChild><Link to="/sales/new"><Plus aria-hidden="true" /> New sale</Link></Button>
            </div>
        </Card>
    );
}
