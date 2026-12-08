import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { AmountInput, Chip, Empty, Field, Loading, PageHeader, SearchBox, selectClass, useDebounced } from '../../components/common';
import { del, get, put } from '../../lib/api';
import { paiseToInput, rupee, toPaise } from '../../lib/format';
import { partTypeLabel, useMeta, useSave } from '../../lib/queries';
import { CompanyModelFields } from '../../components/Pickers';
import { askConfirm } from '../../lib/confirm';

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

    return (
        <div className="space-y-4">
            <PageHeader title="Price list" subtitle="Total = part price + fitting" actions={<Button onClick={() => setForm({ ...empty, part_type: meta?.part_types?.[0]?.key || 'display' })}><Plus className="w-4 h-4 mr-1" /> Price</Button>} />
            <SearchBox value={q} onChange={setQ} placeholder="Search company or model" />
            <div className="flex gap-1.5 overflow-x-auto pb-1">
                <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
            </div>
            {isLoading ? <Loading /> : data.length === 0 ? <Empty text="No prices yet. Add the repair price for each model and quality." /> : (
                <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead><tr className="text-xs text-muted-foreground"><th className="text-left font-medium p-3">Part</th><th className="text-right font-medium p-3">Retailer</th><th className="text-right font-medium p-3">Direct</th></tr></thead>
                        <tbody>
                            {data.map((p) => (
                                <tr key={p.id} onClick={() => edit(p)} className="border-t border-border hover:bg-muted/50 cursor-pointer">
                                    <td className="p-3"><p className="font-semibold">{[p.company, p.model_name].filter(Boolean).join(' ')}</p><p className="text-xs text-muted-foreground">{partTypeLabel(meta, p.part_type)}{p.quality ? ` · ${p.quality}` : ''}</p></td>
                                    <td className="p-3 text-right tabular-nums"><p className="font-bold">{rupee(p.retailer.part + p.retailer.fitting)}</p><p className="text-xs text-muted-foreground">{rupee(p.retailer.part)} + {rupee(p.retailer.fitting)}</p></td>
                                    <td className="p-3 text-right tabular-nums"><p className="font-bold">{rupee(p.direct.part + p.direct.fitting)}</p><p className="text-xs text-muted-foreground">{rupee(p.direct.part)} + {rupee(p.direct.fitting)}</p></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)}>
                {form && (
                    <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
                        <DialogHeader><DialogTitle>{form.id ? 'Edit price' : 'New price'}</DialogTitle></DialogHeader>
                        <div className="space-y-3">
                            <Field label="Category">
                                <select className={selectClass} value={form.part_type} onChange={set('part_type')} disabled={!!form.id}>
                                    {meta?.part_types?.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                                </select>
                            </Field>
                            <CompanyModelFields company={form.company} model={form.model_name} disabled={!!form.id}
                                onChange={(v) => setForm({ ...form, company: v.company, model_name: v.model })} />
                            {spec.has_quality && (
                                <Field label="Quality">
                                    <Input value={form.quality} onChange={set('quality')} list="price-qualities" disabled={!!form.id} className="h-11" />
                                    <datalist id="price-qualities">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                                </Field>
                            )}
                            <p className="font-semibold text-sm pt-1">Retailer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.rp} onChange={set('rp')} /></Field><Field label="Fitting"><AmountInput value={form.rf} onChange={set('rf')} /></Field></div>
                            <p className="font-semibold text-sm pt-1">Direct customer</p>
                            <div className="grid grid-cols-2 gap-2"><Field label="Part price"><AmountInput value={form.dp} onChange={set('dp')} /></Field><Field label="Fitting"><AmountInput value={form.df} onChange={set('df')} /></Field></div>
                            <div className="flex gap-2 pt-1">
                                {form.id && <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Delete" onClick={async () => (await askConfirm({ title: 'Remove this price?', confirmText: 'Remove' })) && remove.mutate(form.id)}><Trash2 className="w-4 h-4" /></Button>}
                                <Button className="flex-1 h-11" disabled={!form.company.trim() || !form.model_name.trim() || bad || save.isPending} onClick={() => save.mutate()}>Save price</Button>
                            </div>
                        </div>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
