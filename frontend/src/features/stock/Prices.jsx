import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Chip, Empty, Field, Loading, PageHeader, SearchBox, SelectField } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { useSort } from '@/shared/hooks/useSort';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { del, get, put } from '@/shared/api/client';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { partTypeLabel, useMeta, useSave } from '@/shared/api/queries';
import { CompanyModelFields } from '@/shared/components/pickers';
import { askConfirm } from '@/shared/lib/confirm';

const empty = { company: '', model_name: '', part_type: 'display', quality: '', rp: '', rf: '', dp: '', df: '' };

/** Price list per company + model, category and quality: Retailer and Direct, each
 * part price + fitting. Repairs and sales use it; only the total is shown. */
export default function Prices() {
    const { data: meta } = useMeta();
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [form, setForm] = useState(null);
    const dq = useDebounced(q);
    const { data = [], isLoading } = useQuery({ queryKey: ['/catalog/prices', dq, partType], queryFn: () => get('/catalog/prices', { q: dq, part_type: partType }) });
    const spec = meta?.part_types?.find((p) => p.key === form?.part_type) || {};
    const save = useSave(() => put('/catalog/prices', {
        company: form.company, model_name: form.model_name, part_type: form.part_type, quality: form.quality,
        retailer: { part: toPaise(form.rp), fitting: toPaise(form.rf) }, direct: { part: toPaise(form.dp), fitting: toPaise(form.df) },
    }), { success: 'Price saved', onDone: () => setForm(null) });
    const remove = useSave((id) => del(`/catalog/prices/${id}`), { success: 'Price removed', onDone: () => setForm(null) });
    const edit = (p) => setForm({
        id: p.id, company: p.company || '', model_name: p.model_name, part_type: p.part_type, quality: p.quality,
        rp: paiseToInput(p.retailer.part), rf: paiseToInput(p.retailer.fitting), dp: paiseToInput(p.direct.part), df: paiseToInput(p.direct.fitting),
    });
    const set = (k) => (v) => setForm({ ...form, [k]: typeof v === 'string' ? v : v.target.value });
    const bad = form && ['rp', 'rf', 'dp', 'df'].some((k) => Number.isNaN(toPaise(form[k])));
    const desktop = useIsDesktop();
    const name = (p) => [p.company, p.model_name].filter(Boolean).join(' ');
    const { rows, th } = useSort(data, {
        model: (p) => name(p).toLowerCase(), cat: (p) => partTypeLabel(meta, p.part_type), quality: (p) => (p.quality || '').toLowerCase(),
        retailer: (p) => p.retailer.part + p.retailer.fitting, direct: (p) => p.direct.part + p.direct.fitting,
    }, ['model', 'cat', 'quality']);

    return (
        <div className="space-y-3 lg:space-y-4">
            <PageHeader title="Price list" subtitle="Total = part price + fitting" actions={<Button onClick={() => setForm({ ...empty, part_type: meta?.part_types?.[0]?.key || 'display' })}><Plus className="w-4 h-4 mr-1" /> Price</Button>} />
            <div className="lg:flex lg:items-center lg:gap-3 space-y-4 lg:space-y-0">
            <div className="lg:w-96 lg:flex-shrink-0"><SearchBox value={q} onChange={setQ} placeholder="Search company or model" /></div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap">
                <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
            </div>
            </div>
            {isLoading ? <Loading /> : data.length === 0 ? <Empty text="No prices yet. Add the repair price for each model and quality." /> : desktop ? (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground">
                            <tr className="border-b border-border">
                                <th colSpan={3} />
                                <th colSpan={3} className="px-3 pt-2.5 text-center font-semibold tracking-wide border-l border-border">RETAILER</th>
                                <th colSpan={3} className="px-3 pt-2.5 text-center font-semibold tracking-wide border-l border-border">DIRECT CUSTOMER</th>
                            </tr>
                            <tr>
                                {th('model', 'Model')}{th('cat', 'Category')}{th('quality', 'Quality')}
                                <th className="p-3 text-right font-medium border-l border-border">Part</th><th className="p-3 text-right font-medium">Fitting</th>{th('retailer', 'Total', true)}
                                <th className="p-3 text-right font-medium border-l border-border">Part</th><th className="p-3 text-right font-medium">Fitting</th>{th('direct', 'Total', true)}
                            </tr>
                        </thead>
                        <tbody className="tabular-nums">
                            {rows.map((p) => (
                                <tr key={p.id} onClick={() => edit(p)} className="item-in border-t border-border hover:bg-muted/50 cursor-pointer">
                                    <td className="p-3 font-medium">{name(p)}</td>
                                    <td className="p-3">{partTypeLabel(meta, p.part_type)}</td>
                                    <td className="p-3 text-muted-foreground">{p.quality || '-'}</td>
                                    <td className="p-3 text-right border-l border-border text-muted-foreground">{rupee(p.retailer.part)}</td>
                                    <td className="p-3 text-right text-muted-foreground">{rupee(p.retailer.fitting)}</td>
                                    <td className="p-3 text-right font-semibold">{rupee(p.retailer.part + p.retailer.fitting)}</td>
                                    <td className="p-3 text-right border-l border-border text-muted-foreground">{rupee(p.direct.part)}</td>
                                    <td className="p-3 text-right text-muted-foreground">{rupee(p.direct.fitting)}</td>
                                    <td className="p-3 text-right font-semibold">{rupee(p.direct.part + p.direct.fitting)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead><tr className="text-xs text-muted-foreground"><th className="text-left font-medium p-3">Part</th><th className="text-right font-medium p-3">Retailer</th><th className="text-right font-medium p-3">Direct</th></tr></thead>
                        <tbody>
                            {data.map((p) => (
                                <tr key={p.id} onClick={() => edit(p)} className="item-in border-t border-border hover:bg-muted/50 cursor-pointer">
                                    <td className="p-3"><p className="font-medium">{[p.company, p.model_name].filter(Boolean).join(' ')}</p><p className="text-xs text-muted-foreground">{partTypeLabel(meta, p.part_type)}{p.quality ? ` · ${p.quality}` : ''}</p></td>
                                    <td className="p-3 text-right tabular-nums"><p className="font-semibold">{rupee(p.retailer.part + p.retailer.fitting)}</p><p className="text-xs text-muted-foreground">{rupee(p.retailer.part)} + {rupee(p.retailer.fitting)}</p></td>
                                    <td className="p-3 text-right tabular-nums"><p className="font-semibold">{rupee(p.direct.part + p.direct.fitting)}</p><p className="text-xs text-muted-foreground">{rupee(p.direct.part)} + {rupee(p.direct.fitting)}</p></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
                {form && (
                    <DialogContent className="sm:max-w-md overflow-y-auto">
                        <DialogHeader><DialogTitle>{form.id ? 'Edit price' : 'New price'}</DialogTitle></DialogHeader>
                        <div className="space-y-3">
                            <Field label="Category">
                                <SelectField value={form.part_type} onChange={(v) => setForm({ ...form, part_type: v })} disabled={!!form.id} title="Category"
                                    options={(meta?.part_types || []).map((p) => [p.key, p.label])} />
                            </Field>
                            <CompanyModelFields company={form.company} model={form.model_name} disabled={!!form.id}
                                onChange={(v) => setForm({ ...form, company: v.company, model_name: v.model })} />
                            {spec.has_quality && (
                                <Field label="Quality">
                                    <Input value={form.quality} onChange={set('quality')} list="price-qualities" disabled={!!form.id} className="h-10" />
                                    <datalist id="price-qualities">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            <p className="font-medium text-sm pt-1">Retailer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.rp} onChange={set('rp')} /></Field><Field label="Fitting"><AmountInput value={form.rf} onChange={set('rf')} /></Field></div>
                            <p className="font-medium text-sm pt-1">Direct customer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.dp} onChange={set('dp')} /></Field><Field label="Fitting"><AmountInput value={form.df} onChange={set('df')} /></Field></div>
                            <div className="flex gap-2 pt-1">
                                {form.id && <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Delete" onClick={async () => (await askConfirm({ title: 'Remove this price?', confirmText: 'Remove' })) && remove.mutate(form.id)}><Trash2 className="w-4 h-4" /></Button>}
                                <Button loading={save.isPending} className="flex-1 h-10" disabled={!form.company.trim() || !form.model_name.trim() || bad || save.isPending} onClick={() => save.mutate()}>Save price</Button>
                            </div>
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
