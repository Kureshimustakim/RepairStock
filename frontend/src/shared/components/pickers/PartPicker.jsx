import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PackageSearch, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { TickBox } from '@/shared/ui/checkbox';
import { Chip, ChipRow, Empty, ListBody, ListLoading, QtyStepper, SearchBox } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { cn } from '@/shared/lib/utils';
import { get } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { useMeta } from '@/shared/api/queries';
import { NewPartForm } from '@/shared/components/pickers/NewPartForm';

/**
 * Easy part picking: search, filter by category, then tap the row.
 * inStockOnly hides empty rows (sales, repairs, damaged).
 * customerType shows the price for retailer or direct.
 * multi (bills): tick several parts with a quantity each, then "Add N parts"
 * gives onPickMany([{ row, qty }]). `taken`: ids already on the bill.
 * `limitToStock`: the quantity cannot go above the pieces in stock (sales).
 */
export function PartPicker({ open, onOpenChange, onPick, onPickMany, multi = false, taken = [], limitToStock = false,
    inStockOnly = false, allowNew = false, title = 'Choose part', priceFor = '' }) {
    const { data: meta } = useMeta();
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [adding, setAdding] = useState(false);
    const [picked, setPicked] = useState({}); // id -> { row, qty } (multi)
    const pickedList = Object.values(picked);
    const close = () => onOpenChange(false);
    const toggle = (row) => setPicked((p) => {
        const next = { ...p };
        if (next[row.id]) delete next[row.id]; else next[row.id] = { row, qty: '1' };
        return next;
    });
    const setQty = (id, qty) => setPicked((p) => ({ ...p, [id]: { ...p[id], qty } }));
    const unpick = (id) => setPicked((p) => { const next = { ...p }; delete next[id]; return next; });
    const addPicked = () => {
        onPickMany(pickedList.map(({ row, qty }) => ({ row, qty: String(Math.max(1, Number(qty) || 1)) })));
        close();
    };
    const dq = useDebounced(q);
    const query = useQuery({
        queryKey: ['/catalog/stock', 'picker', inStockOnly, priceFor, dq, partType],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, in_stock: inStockOnly, limit: 200, ...(priceFor ? { price_for: priceFor } : {}) }),
        // While another search loads the rows stay, but never those with the price for another kind of customer
        placeholderData: (rows, before) => (before?.queryKey[2] === inStockOnly && before.queryKey[3] === priceFor ? rows : undefined),
        enabled: open,
    });
    const parts = query.data || [];

    // It always opens with the list and nothing ticked
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) { setAdding(false); setPicked({}); }
    }

    return (
        <Dialog open={open} onOpenChange={(v) => { if (v) onOpenChange(v); else close(); }}>
            <DialogContent tall={!adding} className="sm:max-w-lg flex flex-col">
                <DialogHeader><DialogTitle>{adding ? 'New part' : title}</DialogTitle></DialogHeader>
                {adding ? (
                    <NewPartForm initialModel={q} onCancel={() => setAdding(false)} onSaved={(row) => {
                        if (multi) { setAdding(false); setPicked((p) => ({ ...p, [row.id]: { row, qty: '1' } })); }
                        else { onPick(row); onOpenChange(false); }
                    }} />
                ) : (
                    <>
                        {/* Search and + New on one row */}
                        <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Model, mark or quality" autoFocus /></div>
                            {allowNew && (
                                <Button variant="outline" className="h-10 rounded-full px-3.5 flex-shrink-0" onClick={() => setAdding(true)}>
                                    <Plus aria-hidden="true" /> New
                                </Button>
                            )}
                        </div>
                        <ChipRow at={partType} label="Category" className="-mx-5 px-5 sm:-mx-6 sm:px-6 -mt-2">
                            <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                            {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                        </ChipRow>
                        <div className="overflow-y-auto overscroll-contain flex-1 min-h-0 -mx-2">
                            <ListBody query={query} id={partType} count={parts.length} className="divide-y divide-border" loading={<ListLoading box="" rowClass="px-3" />} error="Couldn't load the parts." empty={(
                                <Empty icon={PackageSearch} text={inStockOnly ? 'No matching part in stock.' : 'No part matches.'}>
                                    {allowNew && <Button variant="outline" onClick={() => setAdding(true)}><Plus aria-hidden="true" /> New part</Button>}
                                </Empty>
                            )}>
                            {parts.map((row) => {
                                const isTaken = multi && taken.includes(row.id);
                                const sel = picked[row.id];
                                return (
                                    <div key={row.id} role="button" tabIndex={isTaken ? -1 : 0} aria-pressed={multi ? !!sel : undefined} aria-disabled={isTaken || undefined}
                                        onClick={() => { if (isTaken) return; if (multi) toggle(row); else { onPick(row); onOpenChange(false); } }}
                                        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); e.currentTarget.click(); } }}
                                        className={cn('w-full flex items-center justify-between gap-2 py-3 px-3 transition-colors text-left select-none',
                                            isTaken ? 'opacity-50' : sel ? 'bg-brand-soft cursor-pointer' : 'hover:bg-muted active:bg-muted cursor-pointer')}>
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            {multi && <TickBox on={!!sel || isTaken} />}
                                            <span className="min-w-0">
                                                <span className="text-sm font-medium line-clamp-2">{row.label}</span>
                                                {isTaken ? <span className="text-xs text-muted-foreground">Added</span> : priceFor ? (
                                                    <span className={`text-xs ${row.price ? 'text-muted-foreground' : 'text-warning'}`}>
                                                        {row.price ? `Price ${rupee(row.price)}` : 'No price set (add in Prices)'}
                                                    </span>
                                                ) : <span className="text-xs text-muted-foreground">{sel ? `${row.count} in stock · ` : ''}Avg cost {rupee(row.avg_cost)}</span>}
                                            </span>
                                        </span>
                                        {sel ? (
                                            <QtyStepper value={sel.qty} onChange={(v) => setQty(row.id, v)} onBelowMin={() => unpick(row.id)}
                                                max={limitToStock ? row.count : undefined} />
                                        ) : (
                                            <span className={`text-sm font-medium tabular-nums flex-shrink-0 ${row.count === 0 ? 'text-destructive' : ''}`}>{row.count} pcs</span>
                                        )}
                                    </div>
                                );
                            })}
                            </ListBody>
                        </div>
                        {multi && (
                            <Button className="h-11 text-[15px]" disabled={pickedList.length === 0} onClick={addPicked}>
                                {pickedList.length === 0 ? 'Tick the parts to add' : `Add ${pickedList.length} part${pickedList.length > 1 ? 's' : ''}`}
                            </Button>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
