import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Columns3, List, Plus, Wrench } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, Empty, Loading, PageHeader, SearchBox, StickyTop, useDebounced } from '@/shared/components';
import { get } from '@/shared/api/client';
import { STATUS_LABEL, STATUS_STYLE, rupee, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import RepairBoard from '@/features/repairs/RepairBoard';

const FILTERS = [['open', 'Open'], ['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready'], ['delivered', 'Delivered'], ['returned', 'Returned'], ['', 'All']];
const PAGE = 30;

/** Computer only: List | Board switch. */
function ViewSwitch({ board, onView }) {
    const item = (on, label, Icon, v) => (
        <button onClick={() => onView(v)} aria-pressed={on}
            className={cn('flex items-center gap-1.5 h-8 px-3 rounded-lg text-sm font-semibold transition-colors', on ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            <Icon size={15} /> {label}
        </button>
    );
    return <div className="flex p-1 rounded-xl bg-muted">{item(!board, 'List', List, 'list')}{item(board, 'Board', Columns3, 'board')}</div>;
}

/** inSplit: shown beside the details on a computer (one column, chosen card lit).
 * board: the computer board view; onView: switch list / board (computer only). */
export default function Repairs({ selectedId, inSplit = false, board = false, onView }) {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const status = params.get('status') ?? 'open';
    const [q, setQ] = useState('');
    const dq = useDebounced(q);
    const query = useInfiniteQuery({
        queryKey: ['/repairs', status, dq],
        queryFn: ({ pageParam = 0 }) => get('/repairs', { status, q: dq, skip: pageParam, limit: PAGE }),
        getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
        initialPageParam: 0,
        enabled: !board,
    });
    const rows = query.data?.pages.flat() || [];

    return (
        <div>
            <PageHeader title="Repairs" actions={<>
                {onView && <ViewSwitch board={board} onView={onView} />}
                <Button onClick={() => navigate('/repairs/new')}><Plus className="w-4 h-4 mr-1" /> New</Button>
            </>} />
            {board ? (
                <div className="space-y-3">
                    <div className="max-w-md"><SearchBox value={q} onChange={setQ} placeholder="Token, name, phone or model" /></div>
                    <p className="text-xs text-muted-foreground">Drag a card to change its status. Drop on Delivered to enter the amount and deliver.</p>
                    <RepairBoard q={dq} />
                </div>
            ) : <>
            <StickyTop className="space-y-3 mb-1">
                <SearchBox value={q} onChange={setQ} placeholder="Token, name, phone or model" />
                <div className={cn('flex gap-1.5 pb-1', inSplit ? 'lg:flex-wrap overflow-x-auto lg:overflow-visible' : 'overflow-x-auto')}>
                    {FILTERS.map(([key, label]) => <Chip key={key} active={status === key} onClick={() => setParams({ status: key })}>{label}</Chip>)}
                </div>
            </StickyTop>
            {query.isLoading ? <Loading /> : rows.length === 0 ? <Empty icon={Wrench} text={q ? 'No repair matches your search.' : 'No repairs here.'}>
                    {!q && <Button onClick={() => navigate('/repairs/new')}><Plus className="w-4 h-4 mr-1" /> New repair</Button>}
                </Empty> : (
                <div className={cn('grid gap-2', !inSplit && 'md:grid-cols-2')}>
                    {rows.map((r) => (
                        // Keep the filter in the address so the list stays the same beside the details
                        <button key={r.id} onClick={() => navigate(`/repairs/${r.id}${params.toString() ? `?${params}` : ''}`, { replace: inSplit && !!selectedId })}
                            aria-current={r.id === selectedId ? 'true' : undefined}
                            className={cn('item-in pressable lift text-left border rounded-2xl p-4 flex gap-3',
                                r.id === selectedId ? 'bg-secondary border-primary/50 shadow-[inset_4px_0_0_hsl(var(--primary))]' : 'bg-card border-border hover:border-primary/40')}>
                            <Avatar name={r.retailer_name || r.customer_name || r.phone_model} />
                            <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-extrabold">#{r.token}</span>
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                            </div>
                            <p className="font-semibold mt-1 truncate">{r.phone_model} <span className="text-muted-foreground font-normal">· {r.problem}</span></p>
                            <div className="flex justify-between text-sm text-muted-foreground mt-1">
                                <span className="truncate">{r.retailer_name ? `🏪 ${r.retailer_name}` : r.customer_name}</span>
                                <span>{r.total ? rupee(r.total) : r.estimate ? `Est. ${rupee(r.estimate)}` : shortDate(r.created_at)}</span>
                            </div>
                            {r.note && r.status === 'in_repair' && <p className="text-xs text-amber-700 mt-1 truncate">Note: {r.note}</p>}
                            </div>
                        </button>
                    ))}
                </div>
            )}
            {query.hasNextPage && (
                <div className="text-center mt-4">
                    <Button variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>Load more</Button>
                </div>
            )}
            </>}
        </div>
    );
}
