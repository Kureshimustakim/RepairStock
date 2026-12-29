import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Badge, Chip, DateRangeField, Empty, FilterPill, Fold, ListBody, ListLoading, PageHeader, SearchBox, Segmented, StickyTop, TableLoading, rangeText } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { useSort } from '@/shared/hooks/useSort';
import { useBillList, useBillTotals } from '@/features/bills/api';
import { rupee, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/hooks/useMedia';

const TABS = [['sales', 'Sales'], ['purchases', 'Purchases']];

/** Every sale bill and purchase, with search by bill number or name.
 * inSplit: shown beside a bill on a computer (simple rows, chosen row lit).
 * tabFromRoute: on /sales/:id or /purchases/:id, which tab the bill belongs to. */
export default function Bills({ selectedId, inSplit = false, tabFromRoute = null }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const tab = tabFromRoute || (params.get('tab') === 'purchases' ? 'purchases' : 'sales');
    const [q, setQ] = useState('');
    const [from, setFrom] = useState(() => params.get('from') || '');
    const [to, setTo] = useState(() => params.get('to') || '');
    // Opens on active bills; the Cancelled chip switches to the cancelled ones
    const [status, setStatus] = useState('active');
    const dq = useDebounced(q);
    const isSale = tab === 'sales';
    const path = isSale ? '/sales' : '/purchases';
    const filters = { q: dq, date_from: from, date_to: to, status };
    const kind = isSale ? 'sale' : 'purchase';
    const list = useBillList(kind, filters);
    const data = list.data?.pages.flat() ?? [];
    // Header count and total of every matching bill, not only the pages loaded
    const { data: totals } = useBillTotals(kind, filters);
    const table = useIsDesktop() && !inSplit; // a computer with the whole width
    const party = (b) => (isSale ? b.retailer_name : b.supplier_name) || '';
    const { rows, th } = useSort(data, {
        bill: (b) => b.bill_no, date: (b) => b.date, party: (b) => party(b).toLowerCase(), total: (b) => b.total,
        due: (b) => (b.status === 'cancelled' ? -1 : b.total - (b.paid_now || 0)),
    }, ['party']);
    const filtered = q || from || to || status === 'cancelled';
    const newBill = () => navigate(isSale ? '/sales/new' : '/purchases/new');
    const setDates = (f, t) => { setFrom(f); setTo(t); };

    const pickTab = <Segmented tabs label="Sales or purchases" value={tab} onChange={(key) => navigate(key === 'sales' ? '/bills' : '/bills?tab=purchases', { replace: true })} options={TABS} />;
    const cancelledChip = <Chip active={status === 'cancelled'} onClick={() => setStatus(status === 'cancelled' ? 'active' : 'cancelled')}>Cancelled</Chip>;
    const search = <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder={isSale ? 'Bill number or retailer' : 'Bill number or supplier'} /></div>;

    return (
        <div className="space-y-3" style={table ? { '--head-top': '60px' } : undefined}>
            <PageHeader title="Sales & purchases" subtitle={totals ? `${totals.count} ${isSale ? (totals.count === 1 ? 'sale' : 'sales') : (totals.count === 1 ? 'purchase' : 'purchases')} · ${rupee(totals.total)}` : '\u00a0'}
                actions={<Button onClick={newBill} aria-label={isSale ? 'New sale' : 'New purchase'}><Plus aria-hidden="true" /> New</Button>} />
            {table ? (
                <StickyTop className="flex items-center gap-3">
                    {pickTab}
                    {search}
                    <DateRangeField from={from} to={to} onChange={setDates} title="Bill dates" className="w-64 flex-shrink-0" />
                    {cancelledChip}
                </StickyTop>
            ) : (
                <StickyTop>
                    <div className="flex items-center justify-between gap-2">{pickTab}{cancelledChip}</div>
                    <div className="flex gap-2 mt-3">
                        {search}
                        <DateRangeField icon from={from} to={to} onChange={setDates} title="Bill dates" />
                    </div>
                    <Fold open={!!(from || to)} className="pt-2.5"><FilterPill label={rangeText(from, to)} onClear={() => setDates('', '')} /></Fold>
                </StickyTop>
            )}

            <ListBody query={list} id={tab + status} count={data.length} total={totals?.count} loading={table ? <TableLoading cols={isSale ? 6 : 7} right={3} rows={14} /> : <ListLoading initials />} empty={(
                <Empty icon={FileText} text={filtered ? 'No bill matches.' : isSale ? 'No sales yet. A sale takes parts from stock and puts the amount on the retailer\'s account.' : 'No purchases yet. A purchase adds parts to stock and the amount to what you owe.'}>
                    {!filtered && <Button onClick={newBill}><Plus aria-hidden="true" /> {isSale ? 'New sale' : 'New purchase'}</Button>}
                </Empty>
            )}>
                {table ? (
                    <div className="bg-card border border-border rounded-2xl overflow-clip">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    {th('bill', 'Bill')}{th('date', 'Date')}{th('party', isSale ? 'Retailer' : 'Supplier')}
                                    {!isSale && <th scope="col">Supplier bill</th>}
                                    {th('total', 'Total', true)}<th scope="col" className="text-right">Paid now</th>{th('due', 'On account', true)}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((b) => {
                                    const cancelled = b.status === 'cancelled';
                                    const due = b.total - (b.paid_now || 0);
                                    return (
                                        <tr key={b.id} onClick={() => navigate(`${path}/${b.id}`)} className={cn('item-in transition-colors hover:bg-muted cursor-pointer', cancelled && 'text-muted-foreground')}>
                                            <td className="font-medium whitespace-nowrap">
                                                {/* Keyboard: Enter on the number opens the bill, like a click on the row */}
                                                <button type="button" className="rounded" onClick={(e) => { e.stopPropagation(); navigate(`${path}/${b.id}`); }}>#{b.bill_no}</button>
                                            </td>
                                            <td className="whitespace-nowrap text-ink-2">{shortDate(b.date)}</td>
                                            <td className="py-1.5"><span className="flex items-center gap-2.5"><Avatar name={party(b)} className="w-8 h-8 text-xs" />{party(b)}</span></td>
                                            {!isSale && <td className="whitespace-nowrap text-ink-2">{b.bill_ref || '-'}</td>}
                                            <td className={cn('text-right tabular-nums font-semibold', cancelled && 'line-through font-medium')}>{rupee(b.total)}</td>
                                            <td className="text-right tabular-nums text-ink-2">{b.paid_now ? rupee(b.paid_now) : '-'}</td>
                                            <td className="text-right tabular-nums">
                                                {cancelled ? <Badge>Cancelled</Badge> : due > 0 ? <span className="font-medium text-warning">{rupee(due)}</span> : <Badge tone="success">Paid</Badge>}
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
                                        b.id === selectedId ? 'bg-brand-soft' : 'hover:bg-muted active:bg-muted')}>
                                    <span className="flex items-center gap-3 min-w-0">
                                        <Avatar name={party(b)} />
                                        <span className="min-w-0">
                                            <span className="block text-[15px] font-medium truncate">#{b.bill_no} · {party(b)}</span>
                                            <span className="block text-xs text-muted-foreground truncate">
                                                {shortDate(b.date)}{b.bill_ref ? ` · Supplier bill ${b.bill_ref}` : ''}
                                                {!cancelled && due > 0 ? ` · ${rupee(due)} on account` : ''}
                                            </span>
                                        </span>
                                    </span>
                                    <span className="flex-shrink-0 text-right">
                                        <span className={cn('block font-semibold tabular-nums', cancelled && 'line-through text-muted-foreground')}>{rupee(b.total)}</span>
                                        {cancelled ? <span className="block text-xs text-muted-foreground">Cancelled</span> : due <= 0 && <span className="block text-xs text-success">Paid</span>}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </ListBody>
        </div>
    );
}
