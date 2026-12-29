import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Store, Truck } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, Empty, Loading, LoadError, PageHeader, SearchBox, StickyTop } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { rupee } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import PartyForm from '@/features/parties/PartyForm';
import { partyPath, useParties } from '@/features/parties/api';

// Retailers: the order of the list, remembered on this phone
const SORT_KEY = 'retailers-sort';
const SORTS = [['recent', 'Most recent'], ['name', 'A–Z'], ['balance', 'Highest balance']];
const savedSort = () => {
    const v = localStorage.getItem(SORT_KEY);
    return SORTS.some(([key]) => key === v) ? v : 'recent';
};

/** inSplit: shown beside the ledger on a computer (chosen row lit). */
export default function Parties({ type, selectedId, inSplit = false }) {
    const navigate = useNavigate();
    const [q, setQ] = useState('');
    const [show, setShow] = useState('all'); // all, due, inactive
    const onlyDue = show === 'due';
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const path = partyPath(type);
    const { data = [], isLoading, isError, refetch } = useParties(type, { q: dq, show });
    const total = data.reduce((sum, p) => sum + p.balance, 0);
    const isRetailer = type === 'retailer';
    const title = isRetailer ? 'Retailers' : 'Suppliers';
    const [sort, setSortState] = useState(savedSort);
    const setSort = (v) => { localStorage.setItem(SORT_KEY, v); setSortState(v); };
    // The server sends them A–Z; equal ones stay in that order
    const rows = useMemo(() => {
        if (!isRetailer || sort === 'name') return data;
        return [...data].sort(sort === 'balance' ? (a, b) => b.balance - a.balance : (a, b) => (b.last_at || '').localeCompare(a.last_at || ''));
    }, [data, isRetailer, sort]);

    return (
        <div>
            <PageHeader title={title} subtitle={`${type === 'retailer' ? 'To collect' : 'To pay'}: ${rupee(total)}`}
                actions={<Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add</Button>} />
            <StickyTop className="space-y-3 mb-1">
                <SearchBox value={q} onChange={setQ} placeholder={isRetailer ? 'Search shop, owner or mobile' : `Search ${title.toLowerCase()}`} />
                <div className="flex gap-1.5">
                    <Chip active={show === 'all'} onClick={() => setShow('all')}>All</Chip>
                    <Chip active={onlyDue} onClick={() => setShow('due')}>With balance</Chip>
                    <Chip active={show === 'inactive'} onClick={() => setShow('inactive')}>Inactive</Chip>
                </div>
                {isRetailer && (
                    <div className="flex items-center gap-1.5" role="group" aria-label="Sort retailers">
                        <span className="text-[13px] text-muted-foreground mr-0.5">Sort</span>
                        {SORTS.map(([key, label]) => <Chip key={key} active={sort === key} onClick={() => setSort(key)}>{label}</Chip>)}
                    </div>
                )}
            </StickyTop>
            {isError && !data.length ? <LoadError onRetry={refetch} /> : isLoading ? <Loading /> : data.length === 0 ? <Empty icon={type === 'retailer' ? Store : Truck}
                text={q ? 'Nobody matches your search.' : show === 'inactive' ? `No inactive ${title.toLowerCase()}.` : show === 'due' ? 'Nobody has a balance.' : `No ${title.toLowerCase()} yet.`}>
                {!q && show === 'all' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add {type}</Button>}
            </Empty> : (
                <div className="bg-card border border-border rounded-2xl divide-y divide-border">
                    {rows.map((p) => (
                        <button key={p.id} onClick={() => navigate(`${path}/${p.id}`, { replace: inSplit && !!selectedId })} aria-current={p.id === selectedId ? 'true' : undefined}
                            className={cn('item-in w-full min-h-14 flex items-center justify-between gap-3 px-4 py-2.5 lg:py-3 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl',
                                p.id === selectedId ? 'bg-primary-soft' : 'hover:bg-muted/60 active:bg-muted')}>
                            <span className="flex items-center gap-3 min-w-0">
                                <Avatar name={p.name} />
                                <span className="min-w-0">
                                    {/* Retailer: "SHOP | Owner", then "Mobile | Address" (what is missing is left out) */}
                                    <span className={cn('block text-[15px] font-medium leading-snug break-words', p.id === selectedId && 'text-primary')}>
                                        {p.name}{isRetailer && p.owner_name && <span className="font-normal text-ink-2"> | {p.owner_name}</span>}
                                    </span>
                                    <span className="block text-[13px] text-muted-foreground tabular-nums truncate">
                                        {p.mobile || 'No mobile'}{isRetailer && p.address && ` | ${p.address}`}
                                    </span>
                                </span>
                            </span>
                            {/* What they owe is normal (ink); an advance is green and says so; nothing is grey */}
                            <span className="text-right flex-shrink-0">
                                <span className={cn('block text-[15px] font-semibold tabular-nums', p.balance < 0 ? 'text-success' : p.balance === 0 ? 'text-muted-foreground font-medium' : 'text-foreground')}>{rupee(Math.abs(p.balance))}</span>
                                {p.balance < 0 && <span className="block text-xs text-success">Advance</span>}
                            </span>
                        </button>
                    ))}
                </div>
            )}
            <PartyForm open={adding} onOpenChange={setAdding} type={type} onSaved={(p) => navigate(`${path}/${p.id}`)} />
        </div>
    );
}
