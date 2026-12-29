import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownUp, Plus, Store, Truck } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, ChipRow, Empty, ListBody, ListLoading, PageHeader, PickMenu, SearchBox, StickyTop } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { rupee } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import PartyForm from '@/features/parties/PartyForm';
import { partyPath, useParties } from '@/features/parties/api';

// Retailers: the order of the list, remembered on this phone
const SORT_KEY = 'retailers-sort';
const SORTS = [['recent', 'Most recent', 'Recent'], ['name', 'A–Z'], ['balance', 'Highest balance', 'Balance']];
const savedSort = () => {
    const v = localStorage.getItem(SORT_KEY);
    return SORTS.some(([key]) => key === v) ? v : 'recent';
};

/** inSplit: shown beside the ledger on a computer (chosen row lit). */
export default function Parties({ type, selectedId, inSplit = false }) {
    const navigate = useNavigate();
    const [q, setQ] = useState('');
    const [show, setShow] = useState('all'); // all, due, inactive
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const path = partyPath(type);
    const query = useParties(type, { q: dq, show });
    const data = useMemo(() => query.data || [], [query.data]);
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
    // "15 retailers · ₹68,050 to collect": what the list below holds, so it follows the filter and the search
    const howMany = `${data.length} ${show === 'inactive' ? 'inactive ' : ''}${data.length === 1 ? type : `${type}s`}`;
    const summary = show === 'inactive' || !data.length ? howMany : `${howMany} · ${rupee(total)} ${isRetailer ? 'to collect' : 'to pay'}`;

    return (
        <div className="space-y-3">
            <PageHeader title={title} subtitle={query.data ? summary : '\u00a0'}
                actions={<Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add</Button>} />
            <StickyTop className="space-y-3">
                <SearchBox value={q} onChange={setQ} placeholder={isRetailer ? 'Search shop, owner or mobile' : `Search ${title.toLowerCase()}`} />
                <div className="flex items-center gap-2">
                    <ChipRow at={show} label="Show" className="flex-1 min-w-0 max-lg:-ml-4 max-lg:pl-4">
                        <Chip active={show === 'all'} onClick={() => setShow('all')}>All</Chip>
                        <Chip active={show === 'due'} onClick={() => setShow('due')}>With balance</Chip>
                        <Chip active={show === 'inactive'} onClick={() => setShow('inactive')}>Inactive</Chip>
                    </ChipRow>
                    {isRetailer && <PickMenu label="Sort retailers" icon={ArrowDownUp} options={SORTS} value={sort} onChange={setSort} />}
                </div>
            </StickyTop>
            <ListBody query={query} id={show + sort} count={data.length} loading={<ListLoading initials />} empty={(
                <Empty icon={isRetailer ? Store : Truck}
                    text={q ? 'Nobody matches your search.' : show === 'inactive' ? `No inactive ${title.toLowerCase()}.` : show === 'due' ? 'Nobody has a balance.' : isRetailer ? 'No retailers yet. Add the shops that send you phones or buy parts.' : 'No suppliers yet. Add the shops you buy parts from.'}>
                    {!q && show === 'all' && <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add {type}</Button>}
                </Empty>
            )}>
                <div className="bg-card border border-border rounded-2xl divide-y divide-border">
                    {rows.map((p) => (
                        <button key={p.id} onClick={() => navigate(`${path}/${p.id}`, { replace: inSplit && !!selectedId })} aria-current={p.id === selectedId ? 'true' : undefined}
                            className={cn('item-in w-full min-h-14 flex items-center justify-between gap-3 px-4 py-2.5 lg:py-3 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl',
                                p.id === selectedId ? 'bg-brand-soft' : 'hover:bg-muted active:bg-muted')}>
                            <span className="flex items-center gap-3 min-w-0">
                                <Avatar name={p.name} />
                                <span className="min-w-0">
                                    {/* Retailer: "SHOP | Owner", then "Mobile | Address" (what is missing is left out) */}
                                    <span className="block text-[15px] font-medium leading-snug break-words">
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
            </ListBody>
            <PartyForm open={adding} onOpenChange={setAdding} type={type} onSaved={(p) => navigate(`${path}/${p.id}`)} />
        </div>
    );
}
