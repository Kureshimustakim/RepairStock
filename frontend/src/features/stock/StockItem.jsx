import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpDown, Bell, ChevronRight, History, PackageX, PencilLine, Tag } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Chip, Field, QtyStepper } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { CompanyModelFields, PartyPicker, PriceFields, emptyPrice, priceBody, priceFromEntry, priceInvalid } from '@/shared/components/pickers';
import { get, post, put } from '@/shared/api/client';
import { dateTime, rupee, toPaise } from '@/shared/lib/format';
import { partTypeLabel, useMeta, useSave } from '@/shared/api/queries';

const REASON = {
    opening: 'Opening stock', import: 'CSV import', purchase: 'Purchase', sale: 'Sold', repair: 'Used in repair',
    repair_return: 'Back from repair', damaged: 'Damaged', replaced: 'Replacement received', correction: 'Count correction', reversal: 'Cancelled entry',
};

const ACTIONS = [
    ['info', 'Limit', Bell], ['price', 'Price', Tag], ['edit', 'Edit name', PencilLine],
    ['adjust', 'Correct count', ArrowUpDown], ['damaged', 'Damaged', PackageX], ['history', 'History', History],
];

/** One stock row: numbers at the top, six actions as icon buttons (low limit,
 * selling price, name, count correction, damaged entry, history). */
export default function StockItem({ row, onClose }) {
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
    const { data: current } = useQuery({ queryKey: ['/catalog/stock', 'one', row?.id], queryFn: () => get(`/catalog/stock/${row.id}`), enabled: !!row });
    const { data: history = [] } = useQuery({ queryKey: ['/catalog/stock', row?.id, 'history'], queryFn: () => get(`/catalog/stock/${row.id}/history`), enabled: !!row });
    const r = current || row;
    const { data: priceEntry, isLoading: priceLoading } = useQuery({
        queryKey: ['/catalog/prices', 'stock', row?.id], queryFn: () => get(`/catalog/stock/${row.id}/price-entry`), enabled: !!row,
    });
    const savePrice = useSave(() => put('/catalog/prices', {
        company: r.company, model_name: r.model_name, part_type: r.part_type, quality: r.quality, ...priceBody(price),
    }), { success: 'Price saved', onDone: () => setPrice(null) });
    const priceName = [r?.company, r?.model_name, partTypeLabel(meta, r?.part_type), r?.quality].filter(Boolean).join(' ');

    const spec = meta?.part_types?.find((p) => p.key === r?.part_type) || {};
    const saveName = useSave(() => put(`/catalog/stock/${row.id}/details`, {
        company: name.company, model_name: name.model, mark: spec.has_mark ? name.mark : '', quality: spec.has_quality ? name.quality : '',
    }), { success: 'Part name saved', onDone: () => setView('history') });
    const saveLow = useSave(() => put(`/catalog/stock/${row.id}`, { low_limit: Number(low || 0) }), { success: 'Low-stock limit saved', onDone: () => setView('history') });
    const adjust = useSave(() => post(`/catalog/stock/${row.id}/adjust`, { qty: adj.sign * Number(adj.qty), note: adj.note, unit_cost: adj.sign === 1 ? toPaise(adj.cost || '') || 0 : 0 }), {
        success: 'Count corrected', onDone: () => { setAdj({ sign: 1, qty: '1', note: '', cost: '' }); setView('history'); },
    });
    const damage = useSave(() => post('/damaged', { stock_id: row.id, qty: Number(dmg.qty), reason: dmg.reason, state: dmg.state, supplier_id: supplier?.id }), {
        success: 'Damaged part recorded', onDone: () => setView('history'),
    });

    return (
        <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
            {row && (
                <DialogContent className="sm:max-w-md overflow-y-auto gap-3">
                    <DialogHeader className="space-y-0.5">
                        <DialogTitle className="text-base leading-snug pr-6">{r.label}</DialogTitle>
                        <p className="text-xs text-muted-foreground">{[partTypeLabel(meta, r.part_type), r.company].filter(Boolean).join(' · ')}</p>
                    </DialogHeader>

                    {/* The numbers, in one strip */}
                    <div className="grid grid-cols-4 rounded-xl border border-border divide-x divide-border text-center">
                        {[
                            ['In stock', r.count, r.count <= (r.low_limit || 0) && r.low_limit ? 'text-red-700' : ''],
                            ['Avg cost', rupee(r.avg_cost)],
                            ['Value', rupee(r.total_cost)],
                            ['Warn at', r.low_limit ? r.low_limit : 'Off', r.low_limit ? '' : 'text-muted-foreground'],
                        ].map(([label, value, cls]) => (
                            <div key={label} className="py-1.5 px-1 min-w-0">
                                <p className="text-[11px] text-muted-foreground">{label}</p>
                                <p className={cn('text-[15px] font-semibold tabular-nums truncate', cls)}>{value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Selling price at a glance; tap to see or change it */}
                    <button type="button" onClick={() => setView('price')}
                        className="pressable flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-left text-sm">
                        <Tag size={15} className="text-muted-foreground flex-shrink-0" />
                        {priceEntry ? (
                            <span className="flex-1 min-w-0 truncate">Retailer <b className="font-semibold tabular-nums">{rupee(priceEntry.retailer.part + priceEntry.retailer.fitting)}</b>
                                <span className="text-muted-foreground"> · </span>Direct <b className="font-semibold tabular-nums">{rupee(priceEntry.direct.part + priceEntry.direct.fitting)}</b></span>
                        ) : <span className="flex-1 text-amber-700">{priceLoading ? 'Loading price…' : 'No selling price yet'}</span>}
                        <ChevronRight size={15} className="text-muted-foreground flex-shrink-0" />
                    </button>

                    {/* The six actions */}
                    <div className="grid grid-cols-3 gap-1.5">
                        {ACTIONS.map(([k, label, Icon]) => (
                            <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k}
                                className={cn('pressable flex flex-col items-center justify-center gap-1 h-14 rounded-xl border text-xs font-medium',
                                    view === k ? 'bg-primary text-primary-foreground border-primary' : 'bg-white border-border text-foreground hover:bg-muted')}>
                                <Icon size={18} strokeWidth={1.9} />{label}
                            </button>
                        ))}
                    </div>

                    {view === 'info' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Warn when stock is at</span>
                                <QtyStepper value={low} onChange={setLow} onBelowMin={() => setLow('0')} />
                            </div>
                            <p className="text-xs text-muted-foreground">Shows in Low stock when the count is at or below this. 0 = no warning.</p>
                            <Button loading={saveLow.isPending} className="w-full" onClick={() => saveLow.mutate()} disabled={saveLow.isPending || String(r.low_limit || 0) === String(Number(low || 0))}>Save limit</Button>
                        </div>
                    )}
                    {view === 'price' && (
                        <div className="space-y-3">
                            <p className="text-xs text-muted-foreground">Price for {priceName}. The same price is used for every mark.</p>
                            {price ? (
                                <>
                                    <PriceFields value={price} onChange={setPrice} />
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button variant="outline" onClick={() => setPrice(null)}>Cancel</Button>
                                        <Button loading={savePrice.isPending} disabled={priceInvalid(price) || savePrice.isPending} onClick={() => savePrice.mutate()}>Save price</Button>
                                    </div>
                                </>
                            ) : priceLoading ? <p className="text-sm text-muted-foreground">Loading...</p> : priceEntry ? (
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
                                    <p className="text-sm text-amber-700">No price set yet.</p>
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
                                    <Input value={name.mark} onChange={(e) => setName({ ...name, mark: e.target.value })} list="edit-marks" className="h-10" />
                                    <datalist id="edit-marks">{meta?.marks?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            {spec.has_quality && (
                                <Field label="Quality">
                                    <Input value={name.quality} onChange={(e) => setName({ ...name, quality: e.target.value })} list="edit-qualities" className="h-10" />
                                    <datalist id="edit-qualities">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            <p className="text-xs text-muted-foreground">Category stays {partTypeLabel(meta, r.part_type)}. Old bills and repairs keep the old name. The count, cost and history stay with this part.</p>
                            <Button loading={saveName.isPending} className="w-full" disabled={!name.company.trim() || !name.model.trim()} onClick={() => saveName.mutate()}>Save name</Button>
                        </div>
                    )}
                    {view === 'adjust' && (
                        <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-1.5">
                                <Chip active={adj.sign === 1} onClick={() => setAdj({ ...adj, sign: 1 })}>+ Add found pieces</Chip>
                                <Chip active={adj.sign === -1} onClick={() => setAdj({ ...adj, sign: -1 })}>− Remove pieces</Chip>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Pieces</span>
                                <QtyStepper value={adj.qty} onChange={(v) => setAdj({ ...adj, qty: v })} max={adj.sign === -1 ? r.count : undefined} />
                            </div>
                            {adj.sign === 1 && r.count === 0 && (
                                <Field label="Cost per piece" hint="Empty: the last purchase cost.">
                                    <AmountInput value={adj.cost || ''} onChange={(v) => setAdj({ ...adj, cost: v })} />
                                </Field>
                            )}
                            <Input value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="Reason (e.g. counted the shelf)" className="h-10" />
                            <p className="text-xs text-muted-foreground">Stock becomes {r.count + adj.sign * (Number(adj.qty) || 0)}. Purchases and sales change stock by themselves.</p>
                            <Button loading={adjust.isPending} className="w-full"
                                disabled={!(Number(adj.qty) > 0) || (adj.sign === -1 && Number(adj.qty) > r.count) || adjust.isPending} onClick={() => adjust.mutate()}>Save correction</Button>
                        </div>
                    )}
                    {view === 'damaged' && (
                        <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-1.5">
                                <Chip active={dmg.state === 'loss'} onClick={() => setDmg({ ...dmg, state: 'loss' })}>Loss</Chip>
                                <Chip active={dmg.state === 'waiting'} onClick={() => setDmg({ ...dmg, state: 'waiting' })}>Supplier will replace</Chip>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-sm">Pieces</span>
                                <QtyStepper value={dmg.qty} onChange={(v) => setDmg({ ...dmg, qty: v })} max={r.count} />
                            </div>
                            <Input value={dmg.reason} onChange={(e) => setDmg({ ...dmg, reason: e.target.value })} placeholder="Reason (e.g. broke while fitting)" className="h-10" />
                            {dmg.state === 'waiting' && (
                                <Field label="Supplier who will replace it">
                                    <button type="button" onClick={() => setPicker(true)} className="w-full h-10 px-3 text-left rounded-md border border-input bg-white">
                                        {supplier ? supplier.name : <span className="text-muted-foreground">Choose supplier</span>}
                                    </button>
                                </Field>
                            )}
                            <p className="text-xs text-muted-foreground">The pieces leave stock now{dmg.state === 'waiting' ? ' and come back when the replacement is received.' : ' and count as a loss.'}</p>
                            <Button loading={damage.isPending} className="w-full" disabled={!(Number(dmg.qty) > 0) || Number(dmg.qty) > r.count || (dmg.state === 'waiting' && !supplier) || damage.isPending} onClick={() => damage.mutate()}>Save damaged</Button>
                        </div>
                    )}
                    {view === 'history' && (
                        <div className="divide-y divide-border text-sm -mt-1">
                            {history.length === 0 ? <p className="text-muted-foreground py-2">No history.</p> : history.map((h) => (
                                <div key={h.id} className="py-1.5 flex justify-between gap-2">
                                    <div className="min-w-0"><p className="font-medium">{REASON[h.reason] || h.reason}</p><p className="text-xs text-muted-foreground truncate">{dateTime(h.created_at)}{h.note ? ` · ${h.note}` : ''}</p></div>
                                    <div className="text-right"><p className={`font-semibold tabular-nums ${h.qty > 0 ? 'text-green-700' : 'text-red-700'}`}>{h.qty > 0 ? '+' : ''}{h.qty}</p><p className="text-xs text-muted-foreground">= {h.count_after}</p></div>
                                </div>
                            ))}
                        </div>
                    )}
                    <PartyPicker open={picker} onOpenChange={setPicker} type="supplier" onPick={setSupplier} />
                </DialogContent>
            )}
        </Dialog>
    );
}
