import { useEffect, useState } from 'react';
import { ArrowUpDown, Bell, ChevronRight, History, PackageX, PencilLine, Plus, Tag } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, ChooseButton, Field, Fold, ListLoading, LoadError, QtyStepper, Segmented } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { CompanyModelFields, PartyPicker, PriceFields, emptyPrice, priceBody, priceFromEntry, priceInvalid } from '@/shared/components/pickers';
import { dateTime, rupee, toPaise } from '@/shared/lib/format';
import { useSoftChange } from '@/shared/lib/motion';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import { useStockPart, useStockPartActions } from '@/features/stock/api';

const REASON = {
    opening: 'Opening stock', import: 'CSV import', purchase: 'Purchase', sale: 'Sold', repair: 'Used in repair',
    repair_return: 'Back from repair', damaged: 'Damaged', replaced: 'Replacement received', correction: 'Count correction', reversal: 'Cancelled entry',
};

const ACTIONS = [
    ['info', 'Limit', Bell], ['price', 'Price', Tag], ['edit', 'Edit name', PencilLine],
    ['adjust', 'Correct count', ArrowUpDown], ['damaged', 'Damaged', PackageX], ['history', 'History', History],
];

/** One stock row: numbers at the top, six actions as icon buttons (low limit,
 * selling price, name, count correction, damaged entry, history). onAddMark: opens the
 * form for another mark of this model. */
export default function StockItem({ row, onClose, onAddMark }) {
    const { data: meta } = useMeta();
    const [view, setView] = useState('history');
    const [price, setPrice] = useState(null); // edit form; null = showing the price
    const [low, setLow] = useState('');
    const [adj, setAdj] = useState({ sign: 1, qty: '1', note: '' });
    const [dmg, setDmg] = useState({ qty: '1', reason: '', state: 'loss' });
    const [supplier, setSupplier] = useState(null);
    const [picker, setPicker] = useState(false);
    const [name, setName] = useState({ company: '', model: '', mark: '', quality: '' });
    useEffect(() => {
        if (row) { setView('history'); setLow(String(row.low_limit || '0')); setAdj({ sign: 1, qty: '1', note: '' }); setDmg({ qty: '1', reason: '', state: 'loss' }); setSupplier(null); setPrice(null);
            setName({ company: row.company || '', model: row.model_name || '', mark: row.mark || '', quality: row.quality || '' }); }
    }, [row]);
    const part = useStockPart(row?.id);
    const current = part.current.data;
    const history = part.history.data || [];
    const { data: priceEntry, isLoading: priceLoading, isError: priceFailed, refetch: loadPrice } = part.priceEntry;
    const box = useSoftChange(view + !!price);
    const r = current || row;
    const { savePrice, saveName, saveLow, adjust, damage } = useStockPartActions(row?.id, {
        onPriceSaved: () => setPrice(null),
        onSaved: () => setView('history'),
        onAdjusted: () => { setAdj({ sign: 1, qty: '1', note: '', cost: '' }); setView('history'); },
    });
    const priceName = [r?.company, r?.model_name, partTypeLabel(meta, r?.part_type), r?.quality].filter(Boolean).join(' ');

    const spec = meta?.part_types?.find((p) => p.key === r?.part_type) || {};
    // What each save sends, built from the boxes on screen.
    const bodies = {
        price: () => ({ company: r.company, model_name: r.model_name, part_type: r.part_type, quality: r.quality, ...priceBody(price) }),
        name: () => ({ company: name.company, model_name: name.model, mark: spec.has_mark ? name.mark : '', quality: spec.has_quality ? name.quality : '' }),
        adjust: () => ({ qty: adj.sign * Number(adj.qty), note: adj.note, unit_cost: adj.sign === 1 ? toPaise(adj.cost || '') || 0 : 0 }),
        damage: () => ({ qty: Number(dmg.qty), reason: dmg.reason, state: dmg.state, supplier_id: supplier?.id }),
    };

    return (
        <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
            {row && (
                <DialogContent className="sm:max-w-md overflow-y-auto gap-3">
                    <DialogHeader className="space-y-0.5">
                        <DialogTitle className="text-base leading-snug pr-6">{r.label}</DialogTitle>
                        <p className="text-xs text-muted-foreground flex items-center gap-3">
                            {[partTypeLabel(meta, r.part_type), r.company].filter(Boolean).join(' · ')}
                            {(spec.has_mark || spec.has_quality) && (
                                <button type="button" onClick={() => onAddMark(r)} className="-my-2 py-2 inline-flex items-center gap-1 rounded text-[13px] font-medium text-brand-ink hover:text-foreground active:opacity-60">
                                    <Plus size={14} aria-hidden="true" /> Add mark
                                </button>
                            )}
                        </p>
                    </DialogHeader>

                    {/* The numbers, in one strip */}
                    <div className="grid grid-cols-4 rounded-xl border border-border divide-x divide-border text-center">
                        {[
                            ['In stock', r.count === 0 ? '0 Out' : r.low_limit && r.count <= r.low_limit ? `${r.count} Low` : r.count,
                                r.count === 0 ? 'text-destructive' : r.low_limit && r.count <= r.low_limit ? 'text-warning' : ''],
                            ['Avg cost', rupee(r.avg_cost)],
                            ['Value', rupee(r.total_cost)],
                            ['Warn at', r.low_limit ? r.low_limit : 'Off', r.low_limit ? '' : 'text-muted-foreground'],
                        ].map(([label, value, cls]) => (
                            <div key={label} className="py-2 px-1 min-w-0">
                                <p className="text-xs text-muted-foreground">{label}</p>
                                <p className={cn('text-[15px] font-semibold tabular-nums truncate', cls)}>{value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Selling price at a glance; tap to see or change it */}
                    <button type="button" onClick={() => setView('price')}
                        className="pressable flex items-center gap-2 rounded-xl bg-muted px-3 h-10 text-left text-sm hover:bg-primary-soft active:bg-primary-soft">
                        <Tag size={15} className="text-brand-ink flex-shrink-0" aria-hidden="true" />
                        {priceEntry ? (
                            <span className="flex-1 min-w-0 truncate">Retailer <b className="font-semibold tabular-nums">{rupee(priceEntry.retailer.part + priceEntry.retailer.fitting)}</b>
                                <span className="text-muted-foreground"> · </span>Direct <b className="font-semibold tabular-nums">{rupee(priceEntry.direct.part + priceEntry.direct.fitting)}</b></span>
                        ) : <span className={cn('flex-1', priceLoading || priceFailed ? 'text-muted-foreground' : 'text-warning font-medium')}>{priceLoading ? 'Loading price…' : priceFailed ? "Couldn't load the price" : 'No selling price yet'}</span>}
                        <ChevronRight size={15} className="text-muted-foreground flex-shrink-0" aria-hidden="true" />
                    </button>

                    {/* The six actions */}
                    <div className="grid grid-cols-3 gap-1.5">
                        {ACTIONS.map(([k, label, Icon]) => (
                            <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k}
                                className={cn('pressable flex flex-col items-center justify-center gap-1 h-14 rounded-xl border text-xs font-medium',
                                    view === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-ink-2 hover:bg-muted hover:text-foreground active:bg-muted')}>
                                <Icon size={18} strokeWidth={1.9} aria-hidden="true" />{label}
                            </button>
                        ))}
                    </div>

                    <div ref={box}>
                    {view === 'info' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Warn when stock is at</span>
                                <QtyStepper value={low} onChange={setLow} onBelowMin={() => setLow('0')} />
                            </div>
                            <p className="text-xs text-muted-foreground">Shows in Low stock when the count is at or below this. 0 = no warning.</p>
                            <Button loading={saveLow.isPending} className="w-full h-10" onClick={() => saveLow.mutate(Number(low || 0))} disabled={saveLow.isPending || String(r.low_limit || 0) === String(Number(low || 0))}>Save limit</Button>
                        </div>
                    )}
                    {view === 'price' && (
                        <div className="space-y-3">
                            <p className="text-xs text-muted-foreground">Price for {priceName}. The same price is used for every mark.</p>
                            {price ? (
                                <>
                                    <PriceFields value={price} onChange={setPrice} />
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button variant="outline" className="h-10" onClick={() => setPrice(null)}>Cancel</Button>
                                        <Button loading={savePrice.isPending} className="h-10" disabled={priceInvalid(price) || savePrice.isPending} onClick={() => savePrice.mutate(bodies.price())}>Save price</Button>
                                    </div>
                                </>
                            ) : priceLoading ? <ListLoading rows={2} box="rounded-xl border border-border" rowClass="px-3" /> : priceFailed ? <LoadError onRetry={loadPrice} text="Couldn't load the price." /> : priceEntry ? (
                                <>
                                    <div className="rounded-xl border border-border divide-y divide-border text-sm">
                                        {[['Retailer', priceEntry.retailer], ['Direct customer', priceEntry.direct]].map(([label, side]) => (
                                            <div key={label} className="flex justify-between p-3">
                                                <span>{label}</span>
                                                <span className="text-right"><b className="tabular-nums">{rupee(side.part + side.fitting)}</b>
                                                    <span className="block text-xs text-muted-foreground">{rupee(side.part)} + {rupee(side.fitting)} fitting</span></span>
                                            </div>
                                        ))}
                                    </div>
                                    <Button variant="outline" className="w-full" onClick={() => setPrice(priceFromEntry(priceEntry))}>Edit price</Button>
                                </>
                            ) : (
                                <>
                                    <p className="text-sm text-warning font-medium">No price set yet.</p>
                                    <Button className="w-full" onClick={() => setPrice(emptyPrice)}>Set price</Button>
                                </>
                            )}
                        </div>
                    )}
                    {view === 'edit' && (
                        <div className="space-y-3">
                            <CompanyModelFields company={name.company} model={name.model} onChange={(v) => setName({ ...name, ...v })} />
                            {spec.has_mark && (
                                <Field label="Mark">
                                    <Input value={name.mark} onChange={(e) => setName({ ...name, mark: e.target.value })} list="edit-marks" />
                                    <datalist id="edit-marks">{meta?.marks?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            {spec.has_quality && (
                                <Field label="Quality">
                                    <Input value={name.quality} onChange={(e) => setName({ ...name, quality: e.target.value })} list="edit-qualities" />
                                    <datalist id="edit-qualities">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            <p className="text-xs text-muted-foreground">Category stays {partTypeLabel(meta, r.part_type)}. Old bills and repairs keep the old name. The count, cost and history stay with this part.</p>
                            <Button loading={saveName.isPending} className="w-full h-10" disabled={!name.company.trim() || !name.model.trim()} onClick={() => saveName.mutate(bodies.name())}>Save name</Button>
                        </div>
                    )}
                    {view === 'adjust' && (
                        <div className="space-y-2.5">
                            <Segmented label="Add or remove pieces" value={adj.sign} onChange={(sign) => setAdj({ ...adj, sign })} options={[[1, '+ Add found pieces'], [-1, '− Remove pieces']]} />
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Pieces</span>
                                <QtyStepper value={adj.qty} onChange={(v) => setAdj({ ...adj, qty: v })} max={adj.sign === -1 ? r.count : undefined} />
                            </div>
                            <Fold open={adj.sign === 1 && r.count === 0}>
                                <Field label="Cost per piece" hint="Empty: the last purchase cost.">
                                    <AmountInput value={adj.cost || ''} onChange={(v) => setAdj({ ...adj, cost: v })} />
                                </Field>
                            </Fold>
                            <Input value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="Reason (e.g. counted the shelf)" aria-label="Reason" />
                            <p className="text-xs text-muted-foreground">Stock becomes {r.count + adj.sign * (Number(adj.qty) || 0)}. Purchases and sales change stock by themselves.</p>
                            <Button loading={adjust.isPending} className="w-full h-10"
                                disabled={!(Number(adj.qty) > 0) || (adj.sign === -1 && Number(adj.qty) > r.count) || adjust.isPending} onClick={() => adjust.mutate(bodies.adjust())}>Save correction</Button>
                        </div>
                    )}
                    {view === 'damaged' && (
                        <div className="space-y-2.5">
                            <Segmented label="What happens with it" value={dmg.state} onChange={(state) => setDmg({ ...dmg, state })} options={[['loss', 'Loss'], ['waiting', 'Supplier will replace']]} />
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Pieces</span>
                                <QtyStepper value={dmg.qty} onChange={(v) => setDmg({ ...dmg, qty: v })} max={r.count} />
                            </div>
                            <Input value={dmg.reason} onChange={(e) => setDmg({ ...dmg, reason: e.target.value })} placeholder="Reason (e.g. broke while fitting)" aria-label="Reason" />
                            <Fold open={dmg.state === 'waiting'}>
                                <Field label="Supplier who will replace it">
                                    <ChooseButton value={supplier?.name} placeholder="Choose supplier" onClick={() => setPicker(true)} />
                                </Field>
                            </Fold>
                            <p className="text-xs text-muted-foreground">The pieces leave stock now{dmg.state === 'waiting' ? ' and come back when the replacement is received.' : ' and count as a loss.'}</p>
                            <Button loading={damage.isPending} className="w-full h-10" disabled={!(Number(dmg.qty) > 0) || Number(dmg.qty) > r.count || (dmg.state === 'waiting' && !supplier) || damage.isPending} onClick={() => damage.mutate(bodies.damage())}>Save damaged</Button>
                        </div>
                    )}
                    {view === 'history' && (
                        <div className="divide-y divide-border text-sm -mt-1">
                            {part.history.isLoading ? <ListLoading rows={3} box="" rowClass="px-0 h-[53px] lg:h-[53px]" /> : part.history.isError ? <LoadError onRetry={part.history.refetch} text="Couldn't load the history." /> : history.length === 0 ? <p className="text-muted-foreground py-2">No history.</p> : history.map((h) => (
                                <div key={h.id} className="py-2 flex justify-between gap-3">
                                    <div className="min-w-0"><p className="font-medium">{REASON[h.reason] || h.reason}</p><p className="text-xs text-muted-foreground truncate">{dateTime(h.created_at)}{h.note ? ` · ${h.note}` : ''}</p></div>
                                    <div className="text-right flex-shrink-0"><p className={cn('font-semibold tabular-nums', h.qty > 0 ? 'text-success' : 'text-destructive')}>{h.qty > 0 ? `+${h.qty}` : `−${Math.abs(h.qty)}`}</p><p className="text-xs text-muted-foreground tabular-nums">Left {h.count_after}</p></div>
                                </div>
                            ))}
                        </div>
                    )}
                    </div>
                    <PartyPicker open={picker} onOpenChange={setPicker} type="supplier" onPick={setSupplier} />
                </DialogContent>
            )}
        </Dialog>
    );
}
