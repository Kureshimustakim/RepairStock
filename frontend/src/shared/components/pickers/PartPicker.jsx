import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Chip, Empty, Loading, QtyStepper, SearchBox } from '@/shared/components';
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
    const close = () => { onOpenChange(false); setAdding(false); setPicked({}); };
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
    const { data = [], isLoading } = useQuery({
        queryKey: ['/catalog/stock', 'picker', dq, partType, inStockOnly, priceFor],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, in_stock: inStockOnly, limit: 200, ...(priceFor ? { price_for: priceFor } : {}) }),
        enabled: open,
    });

    return (
        <Dialog open={open} onOpenChange={(v) => { if (v) onOpenChange(v); else close(); }}>
            <DialogContent className="sm:max-w-lg flex flex-col">
                <DialogHeader><DialogTitle>{adding ? 'New part' : title}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="overflow-y-auto"><NewPartForm initialModel={q} onCancel={() => setAdding(false)} onSaved={(row) => {
                        setAdding(false);
                        if (multi) setPicked((p) => ({ ...p, [row.id]: { row, qty: '1' } }));
                        else { onPick(row); onOpenChange(false); }
                    }} /></div>
                ) : (
                    <>
                        {/* Search and + New on one row */}
                        <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Model, mark or quality (e.g. y200 oled)" autoFocus /></div>
                            {allowNew && (
                                <Button variant="outline" className="h-10 rounded-full px-3.5 flex-shrink-0" onClick={() => setAdding(true)}>
                                    <Plus className="w-4 h-4" /> New
                                </Button>
                            )}
                        </div>
                        <div className="flex gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1 -mt-1">
                            <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                            {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                        </div>
                        <div className="overflow-y-auto flex-1 min-h-[160px] -mx-1 px-1 divide-y divide-border">
                            {isLoading ? <Loading /> : data.length === 0 ? (
                                <Empty text={inStockOnly ? 'No matching part in stock' : 'No matching part'} />
                            ) : data.map((row) => {
                                const isTaken = multi && taken.includes(row.id);
                                const sel = picked[row.id];
                                return (
                                    <div key={row.id} role="button" tabIndex={isTaken ? -1 : 0} aria-pressed={multi ? !!sel : undefined} aria-disabled={isTaken || undefined}
                                        onClick={() => { if (isTaken) return; if (multi) toggle(row); else { onPick(row); onOpenChange(false); } }}
                                        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); e.currentTarget.click(); } }}
                                        className={cn('w-full flex items-center justify-between gap-2 py-3 px-2.5 transition-colors text-left select-none',
                                            isTaken ? 'opacity-50' : sel ? 'bg-secondary cursor-pointer' : 'hover:bg-muted cursor-pointer')}>
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            {multi && (
                                                <span aria-hidden="true" className={cn('w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0',
                                                    sel || isTaken ? 'bg-primary border-primary text-primary-foreground' : 'border-input bg-card')}>
                                                    {(sel || isTaken) && <Check size={13} strokeWidth={3} />}
                                                </span>
                                            )}
                                            <span className="min-w-0">
                                                <span className="block text-sm font-medium truncate">{row.label}</span>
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
