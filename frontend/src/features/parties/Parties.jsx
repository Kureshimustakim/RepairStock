import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Store, Truck } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, Empty, Loading, PageHeader, SearchBox, StickyTop } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import PartyForm from '@/features/parties/PartyForm';

/** inSplit: shown beside the ledger on a computer (chosen row lit). */
export default function Parties({ type, selectedId, inSplit = false }) {
    const navigate = useNavigate();
    const [q, setQ] = useState('');
    const [show, setShow] = useState('all'); // all, due, inactive
    const onlyDue = show === 'due';
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const { data = [], isLoading } = useQuery({ queryKey: [path, dq, show], queryFn: () => get(path, { q: dq, with_balance: onlyDue, inactive: show === 'inactive' }) });
    const total = data.reduce((sum, p) => sum + p.balance, 0);
    const title = type === 'retailer' ? 'Retailers' : 'Suppliers';

    return (
        <div>
            <PageHeader title={title} subtitle={`${type === 'retailer' ? 'To collect' : 'To pay'}: ${rupee(total)}`}
                actions={<Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add</Button>} />
            <StickyTop className="space-y-3 mb-1">
                <SearchBox value={q} onChange={setQ} placeholder={`Search ${title.toLowerCase()}`} />
                <div className="flex gap-1.5">
                    <Chip active={show === 'all'} onClick={() => setShow('all')}>All</Chip>
                    <Chip active={onlyDue} onClick={() => setShow('due')}>With balance</Chip>
                    <Chip active={show === 'inactive'} onClick={() => setShow('inactive')}>Inactive</Chip>
                </div>
            </StickyTop>
            {isLoading ? <Loading /> : data.length === 0 ? <Empty icon={type === 'retailer' ? Store : Truck}
                text={q ? 'Nobody matches your search.' : show === 'inactive' ? `No inactive ${title.toLowerCase()}.` : show === 'due' ? 'Nobody has a balance.' : `No ${title.toLowerCase()} yet.`}>
                {!q && show === 'all' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add {type}</Button>}
            </Empty> : (
                <div className="bg-card border border-border rounded-2xl divide-y divide-border">
                    {data.map((p) => (
                        <button key={p.id} onClick={() => navigate(`${path}/${p.id}`, { replace: inSplit && !!selectedId })} aria-current={p.id === selectedId ? 'true' : undefined}
                            className={cn('item-in w-full flex items-center justify-between gap-3 px-3.5 py-2.5 lg:p-4 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl',
                                p.id === selectedId ? 'bg-secondary shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'hover:bg-muted/50 active:bg-muted')}>
                            <span className="flex items-center gap-3 min-w-0">
                                <Avatar name={p.name} />
                                <span className="min-w-0">
                                    <span className="block text-[15px] font-medium truncate">{p.name}</span>
                                    <span className="text-xs text-muted-foreground">{p.mobile || 'No mobile'}</span>
                                </span>
                            </span>
                            <span className={`text-[15px] font-semibold tabular-nums ${p.balance > 0 ? 'text-red-700' : p.balance < 0 ? 'text-green-700' : 'text-muted-foreground'}`}>{rupee(p.balance)}</span>
                        </button>
                    ))}
                </div>
            )}
            <PartyForm open={adding} onOpenChange={setAdding} type={type} onSaved={(p) => navigate(`${path}/${p.id}`)} />
        </div>
    );
}
