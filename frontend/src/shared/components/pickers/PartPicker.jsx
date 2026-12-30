import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PackageSearch, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Chip, ChipRow, Empty, ListBody, ListLoading, QtyStepper, SearchBox } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { cn } from '@/shared/lib/utils';
import { get } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { byModel, markName, modelName } from '@/shared/lib/parts';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import { splitCompanyModel } from '@/shared/components/pickers/CompanyModelFields';
import { NewPartForm } from '@/shared/components/pickers/NewPartForm';

/** One part in the list: its name, how many there are, and + (or the quantity once it
 * is picked). A tap anywhere on the row does the same as its +. */
function PartRow({ row, title, detail, priceFor, qty, taken, max, onPick, onQty, onUnpick }) {
    const picked = qty !== undefined;
    const pick = (e) => {
        e.stopPropagation();
        const line = e.currentTarget.closest('[data-part]');
        onPick();
        // With the keyboard the cursor goes on to the quantity, as the + is gone now
        if (e.detail === 0) requestAnimationFrame(() => line.querySelector('[aria-label="One more"]')?.focus());
    };
    const money = priceFor
        ? (row.price ? `, price ${rupee(row.price)}` : '')
        : (row.count > 0 ? `, avg ${rupee(row.avg_cost)}` : '');
    return (
        <div data-part={row.label} onClick={taken || picked ? undefined : pick}
            className={cn('flex items-center justify-between gap-2 min-h-[54px] py-1.5 px-3 text-left select-none transition-colors',
                taken ? 'opacity-50' : !picked && 'cursor-pointer hover:bg-muted active:bg-muted')}>
            <span className="min-w-0">
                <span className="block text-sm font-medium line-clamp-2">{title}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                    {detail && `${detail}, `}<span className={row.count === 0 ? 'text-destructive' : undefined}>{row.count} pcs</span>{money}
                    {priceFor && !row.price && <span className="text-warning">, no price set (add in Prices)</span>}
                </span>
            </span>
            {taken ? <span className="text-xs text-muted-foreground flex-shrink-0">Added</span>
                : picked ? <QtyStepper value={qty} onChange={onQty} onBelowMin={onUnpick} max={max} />
                    : (
                        <button type="button" aria-label={`Add ${row.label}`} onClick={pick}
                            className="pressable w-8 h-8 flex-shrink-0 rounded-full border border-input bg-card flex items-center justify-center hover:bg-muted active:bg-muted">
                            <Plus size={14} aria-hidden="true" />
                        </button>
                    )}
        </div>
    );
}

/**
 * Easy part picking: search, filter by category, then + on the part. A model stands
 * there once, with its marks below.
 * inStockOnly hides empty rows (sales, repairs, damaged).
 * customerType shows the price for retailer or direct.
 * multi (bills): pick several parts with a quantity each, then "Add N parts"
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
    const pick = (row) => {
        if (multi) setPicked((p) => ({ ...p, [row.id]: { row, qty: '1' } }));
        else { onPick(row); close(); }
    };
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
    const models = byModel(parts);

    // "+ New" starts with the model that was searched, when it is one we know: then it
    // is another mark of it
    const newStart = () => {
        const text = q.trim().replace(/\s+/g, ' ').toLowerCase();
        const known = models.map((m) => m.rows[0]).find((r) => text && [r.model_name, modelName(r)].some((name) => name.toLowerCase() === text));
        return known ? { company: known.company, model: known.model_name, part_type: known.part_type }
            : { ...splitCompanyModel(q, meta?.companies), ...(partType ? { part_type: partType } : {}) };
    };

    // It always opens with the list and nothing picked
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
                    <NewPartForm start={newStart()} onCancel={() => setAdding(false)} onSaved={(rows) => {
                        setAdding(false);
                        rows.forEach(pick);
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
                                {models.map(({ key, rows }) => {
                                    const [first] = rows;
                                    const name = <>{modelName(first)} <span className="font-normal text-ink-2">{partTypeLabel(meta, first.part_type)}</span></>;
                                    const line = (row, title, detail) => (
                                        <PartRow key={row.id} row={row} title={title} detail={detail} priceFor={priceFor} qty={picked[row.id]?.qty} taken={multi && taken.includes(row.id)}
                                            max={limitToStock ? row.count : undefined} onPick={() => pick(row)} onQty={(v) => setQty(row.id, v)} onUnpick={() => unpick(row.id)} />
                                    );
                                    if (rows.length === 1) return line(first, <span className="text-[15px] font-semibold">{name}</span>, markName(first));
                                    return (
                                        <div key={key} className="pt-2.5">
                                            <p className="px-3 pb-0.5 text-[15px] font-semibold">{name}</p>
                                            <div className="divide-y divide-border">{rows.map((row) => line(row, markName(row) || 'No mark'))}</div>
                                        </div>
                                    );
                                })}
                            </ListBody>
                        </div>
                        {multi && (
                            <Button className="h-11 text-[15px]" disabled={pickedList.length === 0} onClick={addPicked}>
                                {pickedList.length === 0 ? 'Tap + on the parts to add' : `Add ${pickedList.length} part${pickedList.length > 1 ? 's' : ''}`}
                            </Button>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
