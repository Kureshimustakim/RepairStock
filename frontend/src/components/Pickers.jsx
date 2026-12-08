import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { AmountInput, Chip, Empty, Field, Loading, SearchBox, selectClass, useDebounced } from './common';
import { get, post, put } from '../lib/api';
import { paiseToInput, rupee, toPaise } from '../lib/format';
import { useMeta, useSave } from '../lib/queries';

/** Pick a retailer or supplier, or add a new one on the spot. */
export function PartyPicker({ open, onOpenChange, type = 'retailer', onPick }) {
    const [q, setQ] = useState('');
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState({ name: '', mobile: '' });
    const dq = useDebounced(q);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const { data = [], isLoading } = useQuery({ queryKey: [path, dq], queryFn: () => get(path, { q: dq }), enabled: open });
    const save = useSave(() => post(path, form), {
        onDone: (party) => { setAdding(false); setForm({ name: '', mobile: '' }); onPick(party); onOpenChange(false); },
    });
    const label = type === 'retailer' ? 'retailer' : 'supplier';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md max-h-[85dvh] flex flex-col">
                <DialogHeader><DialogTitle>Choose {label}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="space-y-3">
                        <Field label={type === 'retailer' ? 'Shop name' : 'Name'}>
                            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus className="h-11" />
                        </Field>
                        <Field label="Mobile">
                            <Input value={form.mobile} inputMode="tel" onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="h-11" />
                        </Field>
                        <div className="flex gap-2">
                            <Button variant="outline" className="flex-1" onClick={() => setAdding(false)}>Back</Button>
                            <Button className="flex-1" disabled={!form.name.trim() || save.isPending} onClick={() => save.mutate()}>Save {label}</Button>
                        </div>
                    </div>
                ) : (
                    <>
                        <SearchBox value={q} onChange={setQ} placeholder={`Search ${label}s`} autoFocus />
                        <div className="overflow-y-auto -mx-1 px-1 flex-1 min-h-[120px]">
                            {isLoading ? <Loading /> : data.length === 0 ? <Empty text={`No ${label}s found`} /> : data.map((p) => (
                                <button key={p.id} onClick={() => { onPick(p); onOpenChange(false); }}
                                    className="w-full flex items-center justify-between py-3 px-2 rounded-lg hover:bg-muted text-left border-b border-border last:border-0">
                                    <span>
                                        <span className="block font-semibold">{p.name}</span>
                                        <span className="text-xs text-muted-foreground">{p.mobile}</span>
                                    </span>
                                    <span className="text-sm tabular-nums text-muted-foreground">{rupee(p.balance)}</span>
                                </button>
                            ))}
                        </div>
                        <Button variant="outline" onClick={() => { setAdding(true); setForm({ name: q, mobile: '' }); }}>
                            <Plus className="w-4 h-4 mr-1" /> New {label}
                        </Button>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

/** "vivo y200" -> { company: 'Vivo', model: 'Y200' } when the first word is a known company. */
export function splitCompanyModel(text, companies = []) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const known = companies.find((c) => c.toLowerCase() === (words[0] || '').toLowerCase());
    return known ? { company: known, model: words.slice(1).join(' ') } : { company: '', model: words.join(' ') };
}

/** Company and Model inputs, each suggesting names already used. */
export function CompanyModelFields({ company, model, onChange, disabled = false, autoFocus = false }) {
    const { data: meta } = useMeta();
    const { data: models = [] } = useQuery({
        queryKey: ['/catalog/models', company],
        queryFn: () => get('/catalog/models', { company }),
        enabled: !!company.trim(),
    });
    return (
        <div className="grid grid-cols-2 gap-2">
            <Field label="Company">
                <Input value={company} onChange={(e) => onChange({ company: e.target.value, model })} list="companies-list"
                    placeholder="e.g. Vivo" className="h-11" disabled={disabled} autoFocus={autoFocus} />
                <datalist id="companies-list">{meta?.companies?.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Model">
                <Input value={model} onChange={(e) => onChange({ company, model: e.target.value })} list="models-list"
                    placeholder="e.g. Y200" className="h-11" disabled={disabled} />
                <datalist id="models-list">{models.map((m) => <option key={m.id} value={m.model} />)}</datalist>
            </Field>
        </div>
    );
}

// ---------- selling price boxes (retailer / direct, part + fitting) ----------

export const emptyPrice = { rp: '', rf: '', dp: '', df: '' };
export const priceFromEntry = (e) => (e ? {
    rp: paiseToInput(e.retailer?.part), rf: paiseToInput(e.retailer?.fitting),
    dp: paiseToInput(e.direct?.part), df: paiseToInput(e.direct?.fitting),
} : emptyPrice);
export const priceHasValue = (p) => Object.values(p).some((v) => String(v ?? '').trim() !== '');
export const priceInvalid = (p) => Object.values(p).some((v) => Number.isNaN(toPaise(v)));
export const priceBody = (p) => ({
    retailer: { part: toPaise(p.rp), fitting: toPaise(p.rf) },
    direct: { part: toPaise(p.dp), fitting: toPaise(p.df) },
});

export function PriceFields({ value, onChange }) {
    const set = (k) => (v) => onChange({ ...value, [k]: v });
    const total = (a, b) => (Number.isNaN(toPaise(a)) || Number.isNaN(toPaise(b)) ? '-' : rupee(toPaise(a) + toPaise(b)));
    const row = (label, partKey, fitKey) => (
        <div className="grid grid-cols-[4.5rem_1fr_1fr_4.5rem] gap-2 items-center">
            <span className="text-sm font-semibold">{label}</span>
            <AmountInput value={value[partKey]} onChange={set(partKey)} placeholder="Part" aria-label={`${label} part price`} />
            <AmountInput value={value[fitKey]} onChange={set(fitKey)} placeholder="Fitting" aria-label={`${label} fitting`} />
            <span className="text-sm font-bold tabular-nums text-right">{total(value[partKey], value[fitKey])}</span>
        </div>
    );
    return (
        <div className="space-y-2">
            <div className="grid grid-cols-[4.5rem_1fr_1fr_4.5rem] gap-2 text-xs text-muted-foreground">
                <span /><span>Part price</span><span>Fitting</span><span className="text-right">Total</span>
            </div>
            {row('Retailer', 'rp', 'rf')}
            {row('Direct', 'dp', 'df')}
        </div>
    );
}

/** New stock row form (company, model, category, mark, quality) with an
 * optional selling price. Used by the picker and the Stock screen. */
export function NewPartForm({ initialModel = '', onSaved, onCancel, withCount = false }) {
    const { data: meta } = useMeta();
    const [f, setF] = useState(() => ({
        ...splitCompanyModel(initialModel, meta?.companies), part_type: meta?.part_types?.[0]?.key || 'display',
        mark: '', quality: '', low_limit: '', count: '', unit_cost: '',
    }));
    const spec = meta?.part_types?.find((p) => p.key === f.part_type) || {};
    const [price, setPrice] = useState(emptyPrice);
    const [priceTouched, setPriceTouched] = useState(false);
    const lookupArgs = useDebounced(JSON.stringify({
        company: f.company.trim(), model_name: f.model.trim(), part_type: f.part_type, quality: spec.has_quality ? f.quality.trim() : '',
    }));
    const lookup = JSON.parse(lookupArgs);
    const { data: existing } = useQuery({
        queryKey: ['/catalog/prices', 'lookup', lookupArgs],
        queryFn: () => get('/catalog/prices/lookup', lookup),
        enabled: !!(lookup.company && lookup.model_name && lookup.part_type),
    });
    useEffect(() => {
        if (!priceTouched) setPrice(priceFromEntry(existing));
    }, [existing, priceTouched]);
    const save = useSave(async () => {
        const row = await post('/catalog/stock', {
            company: f.company, model_name: f.model, part_type: f.part_type, mark: f.mark, quality: f.quality,
            low_limit: Number(f.low_limit || 0), count: Number(f.count || 0), unit_cost: Math.round(Number(f.unit_cost || 0) * 100),
        });
        if (priceHasValue(price)) {
            await put('/catalog/prices', { company: f.company, model_name: f.model, part_type: f.part_type, quality: f.quality, ...priceBody(price) });
        }
        return row;
    }, { success: 'Part saved', onDone: onSaved });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    return (
        <div className="space-y-3">
            <Field label="Category">
                <select className={selectClass} value={f.part_type} onChange={set('part_type')}>
                    {meta?.part_types?.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                </select>
            </Field>
            <CompanyModelFields company={f.company} model={f.model} autoFocus onChange={(v) => setF({ ...f, ...v })} />
            {spec.has_mark && (
                <Field label="Mark">
                    <Input value={f.mark} onChange={set('mark')} list="marks-list" placeholder="e.g. Mercury" className="h-11" />
                    <datalist id="marks-list">{meta?.marks?.map((m) => <option key={m} value={m} />)}</datalist>
                </Field>
            )}
            {spec.has_quality && (
                <Field label="Quality">
                    <Input value={f.quality} onChange={set('quality')} list="qualities-list" placeholder="e.g. AAA, OLED" className="h-11" />
                    <datalist id="qualities-list">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                </Field>
            )}
            <div className="grid grid-cols-3 gap-2">
                <Field label="Low limit"><Input value={f.low_limit} onChange={set('low_limit')} inputMode="numeric" placeholder="0" className="h-11" /></Field>
                {withCount && <Field label="Count now"><Input value={f.count} onChange={set('count')} inputMode="numeric" placeholder="0" className="h-11" /></Field>}
                {withCount && <Field label="Cost / piece ₹"><Input value={f.unit_cost} onChange={set('unit_cost')} inputMode="decimal" placeholder="0" className="h-11" /></Field>}
            </div>
            <div className="rounded-xl border border-border p-3 space-y-2">
                <p className="font-semibold text-sm">Selling price <span className="font-normal text-muted-foreground">(optional)</span></p>
                {existing && !priceTouched && (
                    <p className="text-xs text-green-700">Price already set for {[f.company, f.model, spec.label, spec.has_quality ? f.quality : ''].filter(Boolean).join(' ')}. Change it if needed.</p>
                )}
                <PriceFields value={price} onChange={(v) => { setPrice(v); setPriceTouched(true); }} />
                <p className="text-xs text-muted-foreground">One price for every mark of this model{spec.has_quality ? ' and quality' : ''}. Leave empty to add it later.</p>
            </div>
            <div className="flex gap-2">
                {onCancel && <Button variant="outline" className="flex-1" onClick={onCancel}>Back</Button>}
                <Button className="flex-1" disabled={!f.company.trim() || !f.model.trim() || priceInvalid(price) || save.isPending} onClick={() => save.mutate()}>Save part</Button>
            </div>
        </div>
    );
}

/**
 * Easy part picking: search, filter by category, then tap the row.
 * inStockOnly hides empty rows (sales, repairs, damaged).
 * customerType shows the price for retailer or direct.
 */
export function PartPicker({ open, onOpenChange, onPick, inStockOnly = false, allowNew = false, title = 'Choose part', priceFor = '' }) {
    const { data: meta } = useMeta();
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const { data = [], isLoading } = useQuery({
        queryKey: ['/catalog/stock', 'picker', dq, partType, inStockOnly, priceFor],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, in_stock: inStockOnly, limit: 200, ...(priceFor ? { price_for: priceFor } : {}) }),
        enabled: open,
    });

    return (
        <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setAdding(false); }}>
            <DialogContent className="max-w-lg max-h-[90dvh] flex flex-col">
                <DialogHeader><DialogTitle>{adding ? 'New part' : title}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="overflow-y-auto"><NewPartForm initialModel={q} onCancel={() => setAdding(false)} onSaved={(row) => { setAdding(false); onPick(row); onOpenChange(false); }} /></div>
                ) : (
                    <>
                        <SearchBox value={q} onChange={setQ} placeholder="Model, mark or quality (e.g. y200 oled)" autoFocus />
                        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                            <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                            {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                        </div>
                        <div className="overflow-y-auto flex-1 min-h-[160px] -mx-1 px-1">
                            {isLoading ? <Loading /> : data.length === 0 ? (
                                <Empty text={inStockOnly ? 'No matching part in stock' : 'No matching part'} />
                            ) : data.map((row) => (
                                <button key={row.id} onClick={() => { onPick(row); onOpenChange(false); }}
                                    className="w-full flex items-center justify-between py-3 px-2 rounded-lg hover:bg-muted text-left border-b border-border last:border-0">
                                    <span className="min-w-0">
                                        <span className="block font-semibold truncate">{row.label}</span>
                                        {priceFor ? (
                                            <span className={`text-xs ${row.price ? 'text-muted-foreground' : 'text-amber-700'}`}>
                                                {row.price ? `Price ${rupee(row.price)}` : 'No price set (add in Prices)'}
                                            </span>
                                        ) : <span className="text-xs text-muted-foreground">Avg cost {rupee(row.avg_cost)}</span>}
                                    </span>
                                    <span className={`text-sm font-bold tabular-nums ${row.count === 0 ? 'text-red-700' : ''}`}>{row.count} pcs</span>
                                </button>
                            ))}
                        </div>
                        {allowNew && <Button variant="outline" onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> New part</Button>}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
