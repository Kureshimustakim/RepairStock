import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, ShoppingCart } from 'lucide-react';
import { get } from '@/shared/api/client';
import { Button } from '@/shared/ui/button';
import { Card, CardLink, CountUp } from '@/shared/components';
import { rupee, todayISO } from '@/shared/lib/format';
import { useBillTotals } from '@/features/bills/api';
import { cn } from '@/shared/lib/utils';

/** How many and how much today (cancelled ones left out), and the latest `rows` of
 * them. Home asks for it together with its other numbers, so all its cards are
 * complete at the same time. */
export function useTodaySales(rows) {
    const day = todayISO();
    const filters = { q: '', date_from: day, date_to: day, status: 'active' };
    const { data: totals } = useBillTotals('sale', filters);
    const { data: latest, isError } = useQuery({
        queryKey: ['/sales', 'today', day, rows],
        queryFn: () => get('/sales', { ...filters, limit: rows }),
    });
    return { day, totals, latest, isError };
}

/** Today's sales on Home, with See all (the Sales page set to today) and + New sale. */
export default function TodaySales({ rows = 3, className }) {
    const { day, totals, latest, isError } = useTodaySales(rows);

    return (
        <Card className={cn('flex flex-col', className)}
            title={<span className="lg:text-base flex items-center gap-2"><ShoppingCart size={18} className="text-brand-ink" aria-hidden="true" /> Today's sales</span>}
            action={<CardLink to={`/bills?from=${day}&to=${day}`}>See all</CardLink>}>
            <p className="-mt-1 text-[22px] leading-7 font-semibold tabular-nums">
                {totals ? (
                    <>
                        <CountUp value={totals.total} format={rupee} step={100} />
                        <span className="ml-2 text-sm font-normal text-muted-foreground">{totals.count} {totals.count === 1 ? 'sale' : 'sales'}</span>
                    </>
                ) : isError ? '-' : <span className="skeleton block h-5 my-1 w-32" />}
            </p>

            <div className="mt-2 divide-y divide-border">
                {(latest || []).map((s) => (
                    <Link key={s.id} to={`/sales/${s.id}`} className="flex justify-between items-center gap-3 h-10 text-sm transition-opacity hover:opacity-70 active:opacity-60">
                        <span className="truncate"><span className="text-muted-foreground">#{s.bill_no}</span> {s.retailer_name}</span>
                        <span className="tabular-nums font-medium flex-shrink-0">{rupee(s.total)}</span>
                    </Link>
                ))}
                {!latest && !isError && <div className="h-10 flex items-center"><span className="skeleton block h-3.5 w-3/5" /></div>}
                {latest && latest.length === 0 && <p className="h-10 flex items-center text-sm text-muted-foreground">No sales yet today.</p>}
                {isError && !latest && <p className="h-10 flex items-center text-sm text-muted-foreground">Couldn't load today's sales.</p>}
            </div>

            <div className="mt-auto pt-3">
                <Button variant="outline" className="w-full" asChild><Link to="/sales/new"><Plus aria-hidden="true" /> New sale</Link></Button>
            </div>
        </Card>
    );
}
