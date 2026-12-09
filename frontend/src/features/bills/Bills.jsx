import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, FileText, Plus, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, DateRangeField, Empty, Loading, PageHeader, SearchBox, StickyTop, rangeText, useDebounced } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/lib/useMedia';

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
    const { data = [], isLoading } = useQuery({
        queryKey: [path, 'list', dq, from, to, status],
        queryFn: () => get(path, { q: dq, date_from: from, date_to: to, status, limit: 300 }),
    });
    const desktop = useIsDesktop();
    const [sort, setSort] = useState(null); // computer table: { by, desc }, null = newest first from the server
    const party = (b) => (isSale ? b.retailer_name : b.supplier_name) || '';
    const rows = useMemo(() => {
        if (!sort) return data;
        const key = { bill: (b) => b.bill_no, date: (b) => b.date, party: (b) => party(b).toLowerCase(), total: (b) => b.total,
            due: (b) => (b.status === 'cancelled' ? -1 : b.total - (b.paid_now || 0)) }[sort.by];
        return [...data].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (sort.desc ? -1 : 1));
    }, [data, sort, isSale]); // party() only depends on isSale
    const th = (by, label, right = false) => (
        <th className={cn('p-3 font-semibold whitespace-nowrap', right ? 'text-right' : 'text-left')}>
            <button onClick={() => setSort((s) => (s?.by === by ? { by, desc: !s.desc } : { by, desc: by !== 'party' }))}
                className={cn('inline-flex items-center gap-1 hover:text-foreground', sort?.by === by && 'text-foreground')}>
                {label}{sort?.by === by && (sort.desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
            </button>
        </th>
    );
    const active = data.filter((b) => b.status !== 'cancelled');
    const total = active.reduce((s, b) => s + b.total, 0);

    return (
        <div className="space-y-4">
            <PageHeader title="Bills" subtitle={`${active.length} ${isSale ? 'sale bills' : 'purchases'} · ${rupeeShort(total)}`}
                actions={<Button onClick={() => navigate(isSale ? '/sales/new' : '/purchases/new')}><Plus className="w-4 h-4 mr-1" /> {isSale ? 'Sale' : 'Purchase'}</Button>} />
            <StickyTop className="space-y-3 -mb-1">
            <div className="flex gap-1.5">
                <Chip active={isSale} onClick={() => navigate('/bills', { replace: true })}>Sales</Chip>
                <Chip active={!isSale} onClick={() => navigate('/bills?tab=purchases', { replace: true })}>Purchases</Chip>
            </div>
            <div className="flex gap-2">
                <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder={isSale ? 'Bill number or retailer' : 'Bill number, supplier bill no. or supplier'} /></div>
                <DateRangeField icon from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Bill dates" />
            </div>
            {(from || to) && (
                <div className="flex">
                    <button onClick={() => { setFrom(''); setTo(''); }} aria-label={`Remove dates ${rangeText(from, to)}`}
                        className="pressable flex items-center gap-1 pl-3 pr-2 h-7 rounded-full bg-secondary text-xs font-semibold whitespace-nowrap">
                        {rangeText(from, to)} <X size={13} />
                    </button>
                </div>
            )}
            </StickyTop>
            <div className="flex gap-1.5">
                {STATUS.map(([key, label]) => <Chip key={key} active={status === key} onClick={() => setStatus(key)}>{label}</Chip>)}
            </div>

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
                                {!isSale && <th className="p-3 text-left font-semibold">Supplier bill</th>}
                                {th('total', 'Total', true)}<th className="p-3 text-right font-semibold">Paid now</th>{th('due', 'On account', true)}
                                <th className="p-3 text-left font-semibold">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((b) => {
                                const cancelled = b.status === 'cancelled';
                                const due = b.total - (b.paid_now || 0);
                                return (
                                    <tr key={b.id} onClick={() => navigate(`${path}/${b.id}`)} className={cn('item-in border-t border-border hover:bg-muted/50 cursor-pointer', cancelled && 'text-muted-foreground')}>
                                        <td className="p-3 font-semibold whitespace-nowrap">#{b.bill_no}</td>
                                        <td className="p-3 whitespace-nowrap">{shortDate(b.date)}</td>
                                        <td className="p-3"><span className="flex items-center gap-2.5"><Avatar name={party(b)} className={cn('w-8 h-8 text-xs', cancelled && 'opacity-50')} />{party(b)}</span></td>
                                        {!isSale && <td className="p-3 whitespace-nowrap">{b.bill_ref || '-'}</td>}
                                        <td className={cn('p-3 text-right tabular-nums font-bold', cancelled && 'line-through font-medium')}>{rupee(b.total)}</td>
                                        <td className="p-3 text-right tabular-nums">{b.paid_now ? rupee(b.paid_now) : '-'}</td>
                                        <td className={cn('p-3 text-right tabular-nums', !cancelled && due > 0 && 'font-semibold text-amber-800')}>{!cancelled && due > 0 ? rupee(due) : '-'}</td>
                                        <td className="p-3">
                                            {cancelled
                                                ? <span className="text-xs font-semibold text-red-700 bg-red-50 rounded-full px-2 py-0.5">Cancelled</span>
                                                : <span className="text-xs font-semibold text-green-800 bg-green-50 rounded-full px-2 py-0.5">Active</span>}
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
                                className={cn('item-in w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors',
                                    b.id === selectedId ? 'bg-secondary shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'hover:bg-muted/50 active:bg-muted')}>
                                <span className="flex items-center gap-3 min-w-0">
                                <Avatar name={isSale ? b.retailer_name : b.supplier_name} className={cancelled ? 'opacity-50' : ''} />
                                <span className="min-w-0">
                                    <span className="block font-semibold truncate">
                                        #{b.bill_no} · {isSale ? b.retailer_name : b.supplier_name}
                                        {cancelled && <span className="ml-2 text-xs font-semibold text-red-700 bg-red-50 rounded px-1.5 py-0.5">Cancelled</span>}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {shortDate(b.date)}{b.bill_ref ? ` · Supplier bill ${b.bill_ref}` : ''}
                                        {!cancelled && due > 0 ? ` · ${rupee(due)} on account` : ''}
                                    </span>
                                </span>
                                </span>
                                <span className={cn('font-bold tabular-nums', cancelled && 'line-through text-muted-foreground')}>{rupee(b.total)}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
