import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Field, Fold, Hint, SaveBar, SelectField } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get, post, put } from '@/shared/api/client';
import { useMeta, useSave } from '@/shared/api/queries';
import { CompanyModelFields, splitCompanyModel } from '@/shared/components/pickers/CompanyModelFields';
import { emptyPrice, priceBody, priceFromEntry, priceHasValue, priceInvalid, PriceFields } from '@/shared/components/pickers/PriceFields';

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
                <SelectField value={f.part_type} onChange={(v) => setF({ ...f, part_type: v })} title="Category"
                    options={(meta?.part_types || []).map((p) => [p.key, p.label])} />
            </Field>
            <CompanyModelFields company={f.company} model={f.model} autoFocus onChange={(v) => setF({ ...f, ...v })} />
            <Fold open={!!spec.has_mark}>
                <Field label="Mark">
                    <Input value={f.mark} onChange={set('mark')} list="marks-list" placeholder="e.g. Mercury" />
                    <datalist id="marks-list">{meta?.marks?.map((m) => <option key={m} value={m} />)}</datalist>
                </Field>
            </Fold>
            <Fold open={!!spec.has_quality}>
                <Field label="Quality">
                    <Input value={f.quality} onChange={set('quality')} list="qualities-list" placeholder="e.g. AAA, OLED" />
                    <datalist id="qualities-list">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                </Field>
            </Fold>
            <div className="grid grid-cols-3 gap-2">
                <Field label="Low limit"><Input value={f.low_limit} onChange={set('low_limit')} inputMode="numeric" placeholder="0" /></Field>
                {withCount && <Field label="Count now"><Input value={f.count} onChange={set('count')} inputMode="numeric" placeholder="0" /></Field>}
                {withCount && <Field label="Cost / piece ₹"><Input value={f.unit_cost} onChange={set('unit_cost')} inputMode="decimal" placeholder="0" /></Field>}
            </div>
            <div className="rounded-xl border border-border p-3 space-y-2">
                <p className="font-medium text-sm">Selling price <span className="font-normal text-muted-foreground">(optional)</span></p>
                {existing && !priceTouched && (
                    <p className="text-xs text-success">Price already set for {[f.company, f.model, spec.label, spec.has_quality ? f.quality : ''].filter(Boolean).join(' ')}. Change it if needed.</p>
                )}
                <PriceFields value={price} onChange={(v) => { setPrice(v); setPriceTouched(true); }} />
                <p className="text-xs text-muted-foreground">One price for every mark of this model{spec.has_quality ? ' and quality' : ''}. Leave empty to add it later.</p>
            </div>
            <SaveBar inPopup>
                <Hint>{!f.company.trim() || !f.model.trim() ? 'Enter the company and the model to save.' : priceInvalid(price) && 'One price is not right.'}</Hint>
                <div className="flex gap-2">
                {onCancel && <Button variant="outline" className="flex-1 h-10" onClick={onCancel}>Back</Button>}
                <Button loading={save.isPending} className="flex-1 h-10" disabled={!f.company.trim() || !f.model.trim() || priceInvalid(price) || save.isPending} onClick={() => save.mutate()}>Save part</Button>
                </div>
            </SaveBar>
        </div>
    );
}
