import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Columns3, List, Plus, Store, Wrench } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Avatar, Chip, Empty, Loading, LoadError, PageHeader, SearchBox, Segmented, StatusBadge, StickyTop, Tray } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { rupee, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import RepairBoard from '@/features/repairs/RepairBoard';
import { useRepairList } from '@/features/repairs/api';

const FILTERS = [['open', 'Open'], ['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready'], ['delivered', 'Delivered'], ['returned', 'Returned'], ['', 'All']];
const FILTER = 'flex items-center justify-center h-7 px-1 rounded-full text-[11.5px] font-medium whitespace-nowrap'; // seven on one line

/** inSplit: shown beside the details on a computer (one column, chosen card lit).
 * board: the computer board view; onView: switch list / board (computer only). */
export default function Repairs({ selectedId, inSplit = false, board = false, onView }) {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const status = params.get('status') ?? 'open';
    const [q, setQ] = useState('');
    const dq = useDebounced(q);
    const query = useRepairList({ status, q: dq, enabled: !board });
    const rows = query.data?.pages.flat() || [];

    return (
        <div>
            <PageHeader title="Repairs" actions={<>
                {onView && <Segmented tabs label="List or board" value={board ? 'board' : 'list'} onChange={onView} options={[['list', 'List', List], ['board', 'Board', Columns3]]} />}
                <Button onClick={() => navigate('/repairs/new')}><Plus aria-hidden="true" /> New</Button>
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
                {/* The right edge fades on the phone: more chips scroll in from there */}
                <div className={cn('flex gap-1.5 pb-1 pr-6 overflow-x-auto [mask-image:linear-gradient(to_right,black_85%,transparent)] lg:pr-0 lg:[mask-image:none]', inSplit && 'lg:hidden')}>
                    {FILTERS.map(([key, label]) => <Chip key={key} active={status === key} onClick={() => setParams({ status: key })}>{label}</Chip>)}
                </div>
                {/* Computer, beside the details: all filters on one line */}
                {inSplit && (
                    <Tray role="group" aria-label="Status" className="hidden lg:flex" at={FILTERS.findIndex(([key]) => key === status)} itemClass={FILTER}
                        items={FILTERS.map(([key, label]) => ({
                            key, lit: label,
                            el: <button type="button" onClick={() => setParams({ status: key })} aria-pressed={status === key} className={cn(FILTER, 'text-ink-2 transition-colors hover:text-foreground active:text-foreground')}>{label}</button>,
                        }))} />
                )}
            </StickyTop>
            {query.isError && !rows.length ? <LoadError onRetry={() => query.refetch()} /> : query.isLoading ? <Loading /> : rows.length === 0 ? <Empty icon={Wrench} text={q ? 'No repair matches your search.' : 'No repairs here.'}>
                    {!q && <Button onClick={() => navigate('/repairs/new')}><Plus aria-hidden="true" /> New repair</Button>}
                </Empty> : (
                // Phone: one white card with thin lines between rows. Computer: separate cards.
                <div className={cn('max-lg:bg-card max-lg:border max-lg:border-border max-lg:rounded-2xl max-lg:divide-y max-lg:divide-border max-lg:overflow-hidden lg:grid lg:gap-2', !inSplit && 'lg:grid-cols-2')}>
                    {rows.map((r) => (
                        // Keep the filter in the address so the list stays the same beside the details
                        <button key={r.id} onClick={() => navigate(`/repairs/${r.id}${params.toString() ? `?${params}` : ''}`, { replace: inSplit && !!selectedId })}
                            aria-current={r.id === selectedId ? 'true' : undefined}
                            className={cn('item-in pressable w-full text-left flex items-center gap-3 px-3.5 py-2.5 lg:lift lg:border lg:rounded-2xl lg:p-4 lg:items-start',
                                r.id === selectedId ? 'bg-brand-soft lg:border-brand' : 'active:bg-muted lg:bg-card lg:border-border lg:hover:border-input')}>
                            <Avatar name={r.retailer_name || r.customer_name || r.phone_model} />
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm truncate"><span className="font-semibold">#{r.token}</span> <span className="font-medium">{r.phone_model}</span></p>
                                    <StatusBadge status={r.status} />
                                </div>
                                <div className="flex justify-between gap-2 text-xs text-muted-foreground mt-0.5">
                                    <span className="truncate">{r.problem} · {r.retailer_name ? <><Store size={12} className="inline -mt-0.5" aria-label="Retailer" /> {r.retailer_name}</> : r.customer_name}</span>
                                    <span className="tabular-nums flex-shrink-0">{r.total ? rupee(r.total) : r.estimate ? `Est. ${rupee(r.estimate)}` : shortDate(r.created_at)}</span>
                                </div>
                                {r.note && r.status === 'in_repair' && <p className="text-xs text-warning mt-0.5 truncate">Note: {r.note}</p>}
                            </div>
                        </button>
                    ))}
                </div>
            )}
            {query.hasNextPage && (
                <div className="text-center mt-4">
                    <Button variant="outline" loading={query.isFetchingNextPage} loadingText="Loading…" onClick={() => query.fetchNextPage()}>Load more</Button>
                </div>
            )}
            </>}
        </div>
    );
}
