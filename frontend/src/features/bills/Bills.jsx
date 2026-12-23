import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { FileText, Plus, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, DateRangeField, Empty, Loading, PageHeader, SearchBox, StickyTop, rangeText } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { useSort } from '@/shared/hooks/useSort';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/hooks/useMedia';

const PAGE = 50;
const STATUS = [['', 'All'], ['active', 'Active'], ['cancelled', 'Cancelled']];

/** Every sale bill and purchase, with search by bill number or name. */
/** inSplit: shown beside a bill on a computer (simple rows, chosen row lit).
 * tabFromRoute: on /sales/:id or /purchases/:id, which tab the bill belongs to. */
export default function Bills({ selectedId, inSplit = false, tabFromRoute = null }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const tab = tabFromRoute || (params.get('tab') === 'purchases' ? 'purchases' : 'sales');
    const [q, setQ] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [status, setStatus] = useState('');
    const dq = useDebounced(q);
    const isSale = tab === 'sales';
    const path = isSale ? '/sales' : '/purchases';
    const filters = { q: dq, date_from: from, date_to: to, status };
    const list = useInfiniteQuery({
        queryKey: [path, 'list', dq, from, to, status],
        queryFn: ({ pageParam = 0 }) => get(path, { ...filters, skip: pageParam, limit: PAGE }),
        getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
        initialPageParam: 0,
    });
    const data = list.data?.pages.flat() ?? [];
    const isLoading = list.isLoading;
    // Header count and total of every matching bill, not only the pages loaded
    const { data: totals } = useQuery({ queryKey: [path, 'totals', dq, from, to, status], queryFn: () => get(`${path}/totals`, filters) });
    const desktop = useIsDesktop();
    const party = (b) => (isSale ? b.retailer_name : b.supplier_name) || '';
    const { rows, th } = useSort(data, {
        bill: (b) => b.bill_no, date: (b) => b.date, party: (b) => party(b).toLowerCase(), total: (b) => b.total,
        due: (b) => (b.status === 'cancelled' ? -1 : b.total - (b.paid_now || 0)),
    }, ['party']);

    return (
        <div className="space-y-4">
            <PageHeader title="Bills" subtitle={totals ? `${totals.count} ${isSale ? 'sale bills' : 'purchases'} · ${rupeeShort(totals.total)}` : ' '}
                actions={<Button onClick={() => navigate(isSale ? '/sales/new' : '/purchases/new')}><Plus className="w-4 h-4 mr-1" /> {isSale ? 'Sale' : 'Purchase'}</Button>} />
            <StickyTop className="space-y-3 -mb-1">
            {/* Sales / Purchases, then the status, on one row */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <Chip active={isSale} onClick={() => navigate('/bills', { replace: true })}>Sales</Chip>
                <Chip active={!isSale} onClick={() => navigate('/bills?tab=purchases', { replace: true })}>Purchases</Chip>
                <span aria-hidden="true" className="w-px h-5 bg-border mx-1 flex-shrink-0" />
                {STATUS.map(([key, label]) => <Chip key={key} active={status === key} onClick={() => setStatus(key)}>{label}</Chip>)}
            </div>
            <div className="flex gap-2">
                <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder={isSale ? 'Bill number or retailer' : 'Bill number, supplier bill no. or supplier'} /></div>
                <DateRangeField icon from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Bill dates" />
            </div>
            {(from || to) && (
                <div className="flex">
                    <button onClick={() => { setFrom(''); setTo(''); }} aria-label={`Remove dates ${rangeText(from, to)}`}
                        className="pressable flex items-center gap-1 pl-3 pr-2 h-7 rounded-full bg-secondary text-xs font-medium whitespace-nowrap">
                        {rangeText(from, to)} <X size={13} />
                    </button>
                </div>
            )}
            </StickyTop>

            {isLoading ? <Loading /> : data.length === 0 ? (
                <Empty icon={FileText} text={q || from || to || status ? 'No bill matches.' : `No ${isSale ? 'sale bills' : 'purchases'} yet.`}>
                    {!(q || from || to || status) && <Button onClick={() => navigate(isSale ? '/sales/new' : '/purchases/new')}><Plus className="w-4 h-4 mr-1" /> {isSale ? 'New sale' : 'New purchase'}</Button>}
                </Empty>
            ) : desktop && !inSplit ? (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground">
                            <tr>
                                {th('bill', 'Bill')}{th('date', 'Date')}{th('party', isSale ? 'Retailer' : 'Supplier')}
                                {!isSale && <th className="p-3 text-left font-medium">Supplier bill</th>}
                                {th('total', 'Total', true)}<th className="p-3 text-right font-medium">Paid now</th>{th('due', 'On account', true)}
                                <th className="p-3 text-left font-medium">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((b) => {
                                const cancelled = b.status === 'cancelled';
                                const due = b.total - (b.paid_now || 0);
                                return (
                                    <tr key={b.id} onClick={() => navigate(`${path}/${b.id}`)} className={cn('item-in border-t border-border hover:bg-muted/50 cursor-pointer', cancelled && 'text-muted-foreground')}>
                                        <td className="p-3 font-medium whitespace-nowrap">#{b.bill_no}</td>
                                        <td className="p-3 whitespace-nowrap">{shortDate(b.date)}</td>
                                        <td className="p-3"><span className="flex items-center gap-2.5"><Avatar name={party(b)} className={cn('w-8 h-8 text-xs', cancelled && 'opacity-50')} />{party(b)}</span></td>
                                        {!isSale && <td className="p-3 whitespace-nowrap">{b.bill_ref || '-'}</td>}
                                        <td className={cn('p-3 text-right tabular-nums font-semibold', cancelled && 'line-through font-medium')}>{rupee(b.total)}</td>
                                        <td className="p-3 text-right tabular-nums">{b.paid_now ? rupee(b.paid_now) : '-'}</td>
                                        <td className={cn('p-3 text-right tabular-nums', !cancelled && due > 0 && 'font-medium text-amber-800')}>{!cancelled && due > 0 ? rupee(due) : '-'}</td>
                                        <td className="p-3">
                                            {cancelled
                                                ? <span className="text-xs font-medium text-red-700 bg-red-50 rounded-full px-2 py-0.5">Cancelled</span>
                                                : <span className="text-xs font-medium text-green-800 bg-green-50 rounded-full px-2 py-0.5">Active</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                    {data.map((b) => {
                        const cancelled = b.status === 'cancelled';
                        const due = b.total - (b.paid_now || 0);
                        return (
                            <button key={b.id} onClick={() => navigate(`${path}/${b.id}`, { replace: inSplit && !!selectedId })} aria-current={b.id === selectedId ? 'true' : undefined}
                                className={cn('item-in w-full flex items-center justify-between gap-3 px-3.5 py-2.5 lg:px-4 lg:py-3 text-left transition-colors',
                                    b.id === selectedId ? 'bg-secondary shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'hover:bg-muted/50 active:bg-muted')}>
                                <span className="flex items-center gap-3 min-w-0">
                                <Avatar name={isSale ? b.retailer_name : b.supplier_name} className={cancelled ? 'opacity-50' : ''} />
                                <span className="min-w-0">
                                    <span className="block text-[15px] font-medium truncate">
                                        #{b.bill_no} · {isSale ? b.retailer_name : b.supplier_name}
                                        {cancelled && <span className="ml-2 text-xs font-medium text-red-700 bg-red-50 rounded px-1.5 py-0.5">Cancelled</span>}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {shortDate(b.date)}{b.bill_ref ? ` · Supplier bill ${b.bill_ref}` : ''}
                                        {!cancelled && due > 0 ? ` · ${rupee(due)} on account` : ''}
                                    </span>
                                </span>
                                </span>
                                <span className={cn('font-semibold tabular-nums', cancelled && 'line-through text-muted-foreground')}>{rupee(b.total)}</span>
                            </button>
                        );
                    })}
                </div>
            )}
            {list.hasNextPage && (
                <div className="text-center">
                    <Button variant="outline" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>Load more</Button>
                </div>
            )}
        </div>
    );
}
