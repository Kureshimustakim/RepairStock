import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Field } from '@/shared/components';
import { CompanyModelFields, PartyPicker, PriceFields, emptyPrice, priceBody, priceFromEntry, priceInvalid } from '@/shared/components/pickers';
import { get, post, put } from '@/shared/api/client';
import { dateTime, rupee } from '@/shared/lib/format';
import { partTypeLabel, useMeta, useSave } from '@/shared/api/queries';

const REASON = {
    opening: 'Opening stock', import: 'CSV import', purchase: 'Purchase', sale: 'Sold', repair: 'Used in repair',
    repair_return: 'Back from repair', damaged: 'Damaged', replaced: 'Replacement received', correction: 'Count correction', reversal: 'Cancelled entry',
};

/** One stock row: low limit, selling price, count correction, damaged entry and history. */
export default function StockItem({ row, onClose }) {
    const { data: meta } = useMeta();
    const [view, setView] = useState('info');
    const [price, setPrice] = useState(null); // edit form; null = showing the price
    const [low, setLow] = useState('');
    const [adj, setAdj] = useState({ qty: '', note: '' });
    const [dmg, setDmg] = useState({ qty: '1', reason: '', state: 'loss' });
    const [supplier, setSupplier] = useState(null);
    const [picker, setPicker] = useState(false);
    const [name, setName] = useState({ company: '', model: '', mark: '', quality: '' });
    useEffect(() => {
        if (row) { setView('info'); setLow(String(row.low_limit || '')); setAdj({ qty: '', note: '' }); setDmg({ qty: '1', reason: '', state: 'loss' }); setSupplier(null); setPrice(null);
            setName({ company: row.company || '', model: row.model_name || '', mark: row.mark || '', quality: row.quality || '' }); }
    }, [row]);
    const { data: current } = useQuery({ queryKey: ['/catalog/stock', 'one', row?.id], queryFn: () => get(`/catalog/stock/${row.id}`), enabled: !!row });
    const { data: history = [] } = useQuery({ queryKey: ['/catalog/stock', row?.id, 'history'], queryFn: () => get(`/catalog/stock/${row.id}/history`), enabled: !!row && view === 'history' });
    const r = current || row;
    const { data: priceEntry, isLoading: priceLoading } = useQuery({
        queryKey: ['/catalog/prices', 'stock', row?.id], queryFn: () => get(`/catalog/stock/${row.id}/price-entry`), enabled: !!row && view === 'price',
    });
    const savePrice = useSave(() => put('/catalog/prices', {
        company: r.company, model_name: r.model_name, part_type: r.part_type, quality: r.quality, ...priceBody(price),
    }), { success: 'Price saved', onDone: () => setPrice(null) });
    const priceName = [r?.company, r?.model_name, partTypeLabel(meta, r?.part_type), r?.quality].filter(Boolean).join(' ');

    const spec = meta?.part_types?.find((p) => p.key === r?.part_type) || {};
    const saveName = useSave(() => put(`/catalog/stock/${row.id}/details`, {
        company: name.company, model_name: name.model, mark: spec.has_mark ? name.mark : '', quality: spec.has_quality ? name.quality : '',
    }), { success: 'Part name saved', onDone: () => setView('info') });
    const saveLow = useSave(() => put(`/catalog/stock/${row.id}`, { low_limit: Number(low || 0) }), { success: 'Low-stock limit saved' });
    const adjust = useSave(() => post(`/catalog/stock/${row.id}/adjust`, { qty: Number(adj.qty), note: adj.note }), { success: 'Count corrected', onDone: () => setAdj({ qty: '', note: '' }) });
    const damage = useSave(() => post('/damaged', { stock_id: row.id, qty: Number(dmg.qty), reason: dmg.reason, state: dmg.state, supplier_id: supplier?.id }), {
        success: 'Damaged part recorded', onDone: () => setView('info'),
    });

    return (
        <Dialog open={!!row} onOpenChange={(v) => !v && onClose()}>
            {row && (
                <DialogContent className="sm:max-w-md overflow-y-auto">
                    <DialogHeader><DialogTitle>{r.label}</DialogTitle></DialogHeader>
                    <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-muted p-2"><p className="text-xs text-muted-foreground">In stock</p><p className="text-xl font-bold">{r.count}</p></div>
                        <div className="rounded-xl bg-muted p-2"><p className="text-xs text-muted-foreground">Avg cost</p><p className="font-semibold">{rupee(r.avg_cost)}</p></div>
                        <div className="rounded-xl bg-muted p-2"><p className="text-xs text-muted-foreground">Value</p><p className="font-semibold">{rupee(r.total_cost)}</p></div>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto">
                        {[['info', 'Limit'], ['price', 'Price'], ['edit', 'Edit name'], ['adjust', 'Correct count'], ['damaged', 'Damaged'], ['history', 'History']].map(([k, label]) => <Chip key={k} active={view === k} onClick={() => setView(k)}>{label}</Chip>)}
                    </div>

                    {view === 'info' && (
                        <Field label="Low-stock limit" hint="Warn when the count is at or below this. 0 = no warning.">
                            <div className="flex gap-2"><Input value={low} onChange={(e) => setLow(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className="h-10" />
                                <Button loading={saveLow.isPending} variant="outline" className="h-10" onClick={() => saveLow.mutate()} disabled={saveLow.isPending}>Save</Button></div>
                        </Field>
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
                        <div className="space-y-3">
                            <Field label="Change" hint="Use + to add found pieces, - to remove (e.g. -1). Purchases and sales change stock by themselves.">
                                <Input value={adj.qty} onChange={(e) => setAdj({ ...adj, qty: e.target.value.replace(/[^\d-]/g, '') })} placeholder="+2 or -1" className="h-10" />
                            </Field>
                            <Field label="Reason"><Input value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} className="h-10" /></Field>
                            <Button loading={adjust.isPending} className="w-full" disabled={!Number(adj.qty) || adjust.isPending} onClick={() => adjust.mutate()}>Save correction</Button>
                        </div>
                    )}
                    {view === 'damaged' && (
                        <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                                <Chip active={dmg.state === 'loss'} onClick={() => setDmg({ ...dmg, state: 'loss' })}>Loss</Chip>
                                <Chip active={dmg.state === 'waiting'} onClick={() => setDmg({ ...dmg, state: 'waiting' })}>Waiting for replacement</Chip>
                            </div>
                            <Field label="Quantity"><Input value={dmg.qty} onChange={(e) => setDmg({ ...dmg, qty: e.target.value.replace(/\D/g, '') })} inputMode="numeric" className="h-10" /></Field>
                            <Field label="Reason"><Input value={dmg.reason} onChange={(e) => setDmg({ ...dmg, reason: e.target.value })} placeholder="e.g. Broke while fitting" className="h-10" /></Field>
                            {dmg.state === 'waiting' && (
                                <Field label="Supplier who will replace it">
                                    <button type="button" onClick={() => setPicker(true)} className="w-full h-10 px-3 text-left rounded-md border border-input bg-white">
                                        {supplier ? supplier.name : <span className="text-muted-foreground">Choose supplier</span>}
                                    </button>
                                </Field>
                            )}
                            <p className="text-xs text-muted-foreground">The pieces leave stock now{dmg.state === 'waiting' ? ' and come back when the replacement is received.' : ' and count as a loss.'}</p>
                            <Button loading={damage.isPending} className="w-full" disabled={!(Number(dmg.qty) > 0) || Number(dmg.qty) > r.count || (dmg.state === 'waiting' && !supplier) || damage.isPending} onClick={() => damage.mutate()}>Save</Button>
                        </div>
                    )}
                    {view === 'history' && (
                        <div className="divide-y divide-border text-sm">
                            {history.length === 0 ? <p className="text-muted-foreground">No history.</p> : history.map((h) => (
                                <div key={h.id} className="py-2 flex justify-between gap-2">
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
