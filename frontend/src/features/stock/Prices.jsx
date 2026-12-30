import { Fragment, useState } from 'react';
import { Plus, Tags, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Chip, ChipRow, Empty, Field, Hint, ListBody, PageHeader, PickMenu, SearchBox, SelectField, StickyTop, TableLoading } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { useSort } from '@/shared/hooks/useSort';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { byModel, modelName } from '@/shared/lib/parts';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import { usePriceActions, usePrices } from '@/features/stock/api';
import { CompanyModelFields } from '@/shared/components/pickers';
import { askConfirm } from '@/shared/lib/confirm';
import StockTabs from '@/features/stock/StockTabs';

const empty = { company: '', model_name: '', part_type: 'display', quality: '', rp: '', rf: '', dp: '', df: '' };

/** Price list per company + model, category and quality: Retailer and Direct, each
 * part price + fitting. Repairs and sales use it; only the total is shown. A model
 * stands there once, with its qualities below. */
export default function Prices() {
    const { data: meta } = useMeta();
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [form, setForm] = useState(null);
    const dq = useDebounced(q);
    const query = usePrices({ q: dq, partType });
    const data = query.data || [];
    const spec = meta?.part_types?.find((p) => p.key === form?.part_type) || {};
    const { save, remove } = usePriceActions({ onDone: () => setForm(null) });
    const priceBody = () => ({
        company: form.company, model_name: form.model_name, part_type: form.part_type, quality: form.quality,
        retailer: { part: toPaise(form.rp), fitting: toPaise(form.rf) }, direct: { part: toPaise(form.dp), fitting: toPaise(form.df) },
    });
    const edit = (p) => setForm({
        id: p.id, company: p.company || '', model_name: p.model_name, part_type: p.part_type, quality: p.quality,
        rp: paiseToInput(p.retailer.part), rf: paiseToInput(p.retailer.fitting), dp: paiseToInput(p.direct.part), df: paiseToInput(p.direct.fitting),
    });
    const set = (k) => (v) => setForm({ ...form, [k]: typeof v === 'string' ? v : v.target.value });
    const bad = form && ['rp', 'rf', 'dp', 'df'].some((k) => Number.isNaN(toPaise(form[k])));
    const desktop = useIsDesktop();
    const types = (meta?.part_types || []).map((p) => [p.key, p.label]);
    const newPrice = () => setForm({ ...empty, part_type: meta?.part_types?.[0]?.key || 'display' });
    const { rows, th } = useSort(data, {
        model: (p) => modelName(p).toLowerCase(), cat: (p) => partTypeLabel(meta, p.part_type), quality: (p) => (p.quality || '').toLowerCase(),
        retailer: (p) => p.retailer.part + p.retailer.fitting, direct: (p) => p.direct.part + p.direct.fitting,
    }, ['model', 'cat', 'quality']);
    const sameModel = (a, b) => !!b && a.company === b.company && a.model_name === b.model_name && a.part_type === b.part_type;
    // Phone: the total, and what it is made of
    const amount = (side) => (
        <td className="py-2 text-right tabular-nums"><p className="font-semibold">{rupee(side.part + side.fitting)}</p><p className="text-xs text-muted-foreground">{rupee(side.part)} + {rupee(side.fitting)}</p></td>
    );

    return (
        <div className="space-y-3 lg:[--head-top:60px]">
            <PageHeader title="Price list" subtitle="Total = part price + fitting" actions={<Button onClick={newPrice}><Plus aria-hidden="true" /> Price</Button>} />
            {!desktop && <StockTabs active="prices" />}
            <StickyTop className={desktop ? 'flex items-center gap-3' : 'space-y-3 !mt-1'}>
                {desktop && <StockTabs active="prices" />}
                <div className="lg:flex-1 lg:min-w-60"><SearchBox value={q} onChange={setQ} placeholder="Search company or model" /></div>
                {desktop ? (
                    <PickMenu label="Category" icon={Tags} options={[['', 'All categories'], ...types]} value={partType} onChange={setPartType} className="h-10 px-4 text-sm" />
                ) : (
                    <ChipRow at={partType} label="Category" className="-mx-4 px-4">
                        <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                        {types.map(([key, label]) => <Chip key={key} active={partType === key} onClick={() => setPartType(key)}>{label}</Chip>)}
                    </ChipRow>
                )}
            </StickyTop>
            <ListBody query={query} id={partType} count={data.length} error="Couldn't load the prices." loading={<TableLoading cols={desktop ? 9 : 3} right={desktop ? 6 : 2} rows={14} twoHeads={desktop} twoLines={!desktop} />} empty={q || partType ? <Empty icon={Tags} text="No price matches." /> : (
                <Empty icon={Tags} text="No prices yet. Add the repair price for each model and quality.">
                    <Button onClick={newPrice}><Plus aria-hidden="true" /> Add price</Button>
                </Empty>
            )}>
            {desktop ? (
                <div className="bg-card border border-border rounded-2xl overflow-clip">
                    <table className="data-table">
                        <thead>
                            <tr className="border-b border-border">
                                <th colSpan={3} />
                                <th colSpan={3} scope="colgroup" className="text-center font-semibold text-foreground border-l border-border">Retailer</th>
                                <th colSpan={3} scope="colgroup" className="text-center font-semibold text-foreground border-l border-border">Direct customer</th>
                            </tr>
                            <tr>
                                {th('model', 'Model')}{th('cat', 'Category')}{th('quality', 'Quality')}
                                <th className="text-right border-l border-border">Part</th><th className="text-right">Fitting</th>{th('retailer', 'Total', true)}
                                <th className="text-right border-l border-border">Part</th><th className="text-right">Fitting</th>{th('direct', 'Total', true)}
                            </tr>
                        </thead>
                        <tbody className="tabular-nums">
                            {rows.map((p, i) => (
                                <tr key={p.id} onClick={() => edit(p)} className="item-in transition-colors hover:bg-muted cursor-pointer">
                                    {/* The name only on the first of its rows. Keyboard: Enter on the quality opens the price, like a click on the row */}
                                    <td className="font-semibold">{sameModel(p, rows[i - 1]) ? <span className="sr-only">{modelName(p)}</span> : modelName(p)}</td>
                                    <td className="text-ink-2">{!sameModel(p, rows[i - 1]) && partTypeLabel(meta, p.part_type)}</td>
                                    <td><button type="button" className="rounded text-left" onClick={(e) => { e.stopPropagation(); edit(p); }}>{p.quality || <span className="text-placeholder">-</span>}</button></td>
                                    <td className="text-right border-l border-border text-muted-foreground">{rupee(p.retailer.part)}</td>
                                    <td className="text-right text-muted-foreground">{rupee(p.retailer.fitting)}</td>
                                    <td className="text-right font-semibold">{rupee(p.retailer.part + p.retailer.fitting)}</td>
                                    <td className="text-right border-l border-border text-muted-foreground">{rupee(p.direct.part)}</td>
                                    <td className="text-right text-muted-foreground">{rupee(p.direct.fitting)}</td>
                                    <td className="text-right font-semibold">{rupee(p.direct.part + p.direct.fitting)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    <table className="data-table">
                        <thead><tr><th>Model</th><th className="text-right">Retailer</th><th className="text-right">Direct</th></tr></thead>
                        <tbody>
                            {byModel(data).map(({ key, rows: [first, ...more] }) => (more.length === 0 ? (
                                <tr key={key} onClick={() => edit(first)} className="item-in transition-colors active:bg-muted cursor-pointer">
                                    <td className="py-2.5"><p className="font-semibold">{modelName(first)}</p><p className="text-xs text-muted-foreground">{[partTypeLabel(meta, first.part_type), first.quality].filter(Boolean).join(' · ')}</p></td>
                                    {amount(first.retailer)}{amount(first.direct)}
                                </tr>
                            ) : (
                                <Fragment key={key}>
                                    <tr><td colSpan={3} className="h-auto pt-2.5 pb-0.5 text-[15px] font-semibold">{modelName(first)}<span className="font-normal text-ink-2"> · {partTypeLabel(meta, first.part_type)}</span></td></tr>
                                    {[first, ...more].map((p) => (
                                        <tr key={p.id} onClick={() => edit(p)} className="border-t-0 transition-colors active:bg-muted cursor-pointer">
                                            <td className="py-2 text-ink-2">{p.quality || 'No quality'}</td>
                                            {amount(p.retailer)}{amount(p.direct)}
                                        </tr>
                                    ))}
                                </Fragment>
                            )))}
                        </tbody>
                    </table>
                </div>
            )}
            </ListBody>
            <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
                {form && (
                    <DialogContent className="sm:max-w-md overflow-y-auto">
                        <DialogHeader><DialogTitle>{form.id ? 'Edit price' : 'New price'}</DialogTitle></DialogHeader>
                        <div className="space-y-3">
                            <Field label="Category">
                                <SelectField value={form.part_type} onChange={(v) => setForm({ ...form, part_type: v })} disabled={!!form.id} title="Category"
                                    options={types} />
                            </Field>
                            <CompanyModelFields company={form.company} model={form.model_name} disabled={!!form.id}
                                onChange={(v) => setForm({ ...form, company: v.company, model_name: v.model })} />
                            {spec.has_quality && (
                                <Field label="Quality">
                                    <Input value={form.quality} onChange={set('quality')} list="price-qualities" disabled={!!form.id} />
                                    <datalist id="price-qualities">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            <p className="font-medium text-sm pt-1">Retailer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.rp} onChange={set('rp')} /></Field><Field label="Fitting"><AmountInput value={form.rf} onChange={set('rf')} /></Field></div>
                            <p className="font-medium text-sm pt-1">Direct customer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.dp} onChange={set('dp')} /></Field><Field label="Fitting"><AmountInput value={form.df} onChange={set('df')} /></Field></div>
                            <div className="pt-1">
                            <Hint>{!form.company.trim() || !form.model_name.trim() ? 'Enter the company and the model to save.' : bad && 'One amount is not right.'}</Hint>
                            <div className="flex gap-2">
                                {form.id && <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Delete" onClick={async () => (await askConfirm({ title: 'Remove this price?', confirmText: 'Remove' })) && remove.mutate(form.id)}><Trash2 aria-hidden="true" /></Button>}
                                <Button loading={save.isPending} className="flex-1 h-10" disabled={!form.company.trim() || !form.model_name.trim() || bad || save.isPending} onClick={() => save.mutate(priceBody())}>Save price</Button>
                            </div>
                            </div>
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
