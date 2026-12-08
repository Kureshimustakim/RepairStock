import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Avatar, Chip, Empty, Loading, PageHeader, SearchBox, StickyTop, useDebounced } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';

const STATUS = [['', 'All'], ['active', 'Active'], ['cancelled', 'Cancelled']];

/** Every sale bill and purchase, with search by bill number or name. */
export default function Bills() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = params.get('tab') === 'purchases' ? 'purchases' : 'sales';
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
    const active = data.filter((b) => b.status !== 'cancelled');
    const total = active.reduce((s, b) => s + b.total, 0);

    return (
        <div className="space-y-4">
            <PageHeader title="Bills" subtitle={`${active.length} ${isSale ? 'sale bills' : 'purchases'} · ${rupeeShort(total)}`}
                actions={<Button onClick={() => navigate(isSale ? '/sales/new' : '/purchases/new')}><Plus className="w-4 h-4 mr-1" /> {isSale ? 'Sale' : 'Purchase'}</Button>} />
            <StickyTop className="space-y-3 -mb-1">
            <div className="flex gap-1.5">
                <Chip active={isSale} onClick={() => setParams({}, { replace: true })}>Sales</Chip>
                <Chip active={!isSale} onClick={() => setParams({ tab: 'purchases' }, { replace: true })}>Purchases</Chip>
            </div>
            <SearchBox value={q} onChange={setQ} placeholder={isSale ? 'Bill number or retailer' : 'Bill number, supplier bill no. or supplier'} />
            </StickyTop>
            <div className="flex gap-2">
                <label className="flex-1 text-xs text-muted-foreground">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 mt-1" /></label>
                <label className="flex-1 text-xs text-muted-foreground">To<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 mt-1" /></label>
            </div>
            <div className="flex gap-1.5">
                {STATUS.map(([key, label]) => <Chip key={key} active={status === key} onClick={() => setStatus(key)}>{label}</Chip>)}
            </div>

            {isLoading ? <Loading /> : data.length === 0 ? (
                <Empty icon={FileText} text={q || from || to || status ? 'No bill matches.' : `No ${isSale ? 'sale bills' : 'purchases'} yet.`}>
                    {!(q || from || to || status) && <Button onClick={() => navigate(isSale ? '/sales/new' : '/purchases/new')}><Plus className="w-4 h-4 mr-1" /> {isSale ? 'New sale' : 'New purchase'}</Button>}
                </Empty>
            ) : (
                <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                    {data.map((b) => {
                        const cancelled = b.status === 'cancelled';
                        const due = b.total - (b.paid_now || 0);
                        return (
                            <button key={b.id} onClick={() => navigate(`${path}/${b.id}`)}
                                className="item-in w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50 active:bg-muted transition-colors">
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
