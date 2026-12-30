import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Field, Fold, Hint, SaveBar, SelectField } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get, post } from '@/shared/api/client';
import { useMeta, useSave } from '@/shared/api/queries';
import { toPaise } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { CompanyModelFields } from '@/shared/components/pickers/CompanyModelFields';
import { priceBody, priceFromEntry, priceHasValue, priceInvalid, PriceFields } from '@/shared/components/pickers/PriceFields';

const emptyLine = { mark: '', quality: '', count: '', cost: '' };
const same = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** The selling price of one quality. A price that is there already is filled in;
 * value stays empty until the owner types in it. */
function QualityPrice({ part, title, value, onChange }) {
    const now = JSON.stringify(part);
    const args = useDebounced(now);
    const { data: found } = useQuery({
        queryKey: ['/catalog/prices', 'lookup', args],
        queryFn: () => get('/catalog/prices/lookup', JSON.parse(args)),
        enabled: !!(part.company && part.model_name && part.part_type),
    });
    const existing = args === now ? found : null; // not the price of what stood there a moment ago
    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{title}{existing && !value && <span className="font-normal text-xs text-success"> · set already, change it if needed</span>}</p>
            <PriceFields value={value || priceFromEntry(existing)} onChange={onChange} />
        </div>
    );
}

/** New parts of one model: company and model once, then a line for each mark with its
 * pieces and cost. Used by the Stock screen (withCount) and the picker (no pieces
 * there, they come with the bill). An empty line is not saved.
 * start: { company, model, part_type } already filled in. onSaved(rows). */
export function NewPartForm({ start = {}, onSaved, onCancel, withCount = false }) {
    const { data: meta } = useMeta();
    const [f, setF] = useState(() => ({ company: '', model: '', part_type: meta?.part_types?.[0]?.key || 'display', low_limit: '', ...start }));
    const [typed, setTyped] = useState([emptyLine]);
    const [prices, setPrices] = useState({}); // quality -> what was typed
    const [more, setMore] = useState(false);
    const known = !!(start.company && start.model);

    const spec = meta?.part_types?.find((p) => p.key === f.part_type) || {};
    const hasMarks = !!(spec.has_mark || spec.has_quality);
    const setLine = (i, k) => (e) => setTyped((all) => all.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)));

    // What will be saved: only what this category uses, without the empty lines
    const lines = (hasMarks ? typed : typed.slice(0, 1)).map((l) => ({
        mark: spec.has_mark ? l.mark : '', quality: spec.has_quality ? l.quality : '', count: withCount ? l.count : '', cost: withCount ? l.cost : '',
    }));
    const filled = lines.filter((l) => Object.values(l).some((v) => v.trim()));
    const toSave = filled.length ? filled : lines.slice(0, 1);
    const names = toSave.map((l) => `${same(l.mark)}|${same(l.quality)}`);
    const twice = toSave.find((l, i) => names.indexOf(names[i]) !== i);
    const qualities = [...new Map(toSave.map((l) => [same(l.quality), l.quality.trim()]))]; // [key, as typed]
    const priced = qualities.filter(([key]) => prices[key] && priceHasValue(prices[key]));

    const wrong = !f.company.trim() || !f.model.trim() ? 'Enter the company and the model to save.'
        : twice ? `${[twice.mark, twice.quality].map((v) => v.trim()).filter(Boolean).join(' ') || 'A part without a mark'} is there twice.`
            : toSave.some((l) => !/^\d*$/.test(l.count.trim())) ? 'Pieces must be a whole number.'
                : toSave.some((l) => !(toPaise(l.cost) >= 0)) ? 'One cost is not right.'
                    : priced.some(([key]) => priceInvalid(prices[key])) ? 'One selling price is not right.' : '';

    const save = useSave(() => post('/catalog/stock/many', {
        company: f.company, model_name: f.model, part_type: f.part_type, low_limit: Number(f.low_limit || 0),
        lines: toSave.map((l) => ({ mark: l.mark, quality: l.quality, count: Number(l.count || 0), unit_cost: toPaise(l.cost) })),
        prices: priced.map(([key, quality]) => ({ quality, ...priceBody(prices[key]) })),
    }), { success: (rows) => (rows.length === 1 ? 'Part saved' : `${rows.length} parts saved`), onDone: onSaved });

    const columns = {
        gridTemplateColumns: [spec.has_mark && 'minmax(0,1.15fr)', spec.has_quality && 'minmax(0,1fr)',
            withCount && (hasMarks ? '3.75rem' : 'minmax(0,1fr)'), withCount && (hasMarks ? '5rem' : 'minmax(0,1fr)')].filter(Boolean).join(' '),
    };
    const box = (i, k, label, props) => (
        <Input value={typed[i][k]} onChange={setLine(i, k)} aria-label={typed.length > 1 && hasMarks ? `${label}, line ${i + 1}` : label} {...props}
            className={cn('px-2.5', props.className)} />
    );

    return (
        // On a phone the small list arrow in the boxes would hide the end of a name; the
        // names are offered while typing all the same
        <div className="space-y-4 max-sm:[&_input::-webkit-calendar-picker-indicator]:!hidden">
            <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,2.4fr)] gap-2">
                <Field label="Category">
                    <SelectField value={f.part_type} onChange={(v) => setF({ ...f, part_type: v })} title="Category"
                        options={(meta?.part_types || []).map((p) => [p.key, p.label])} className="gap-1 max-sm:px-2.5" />
                </Field>
                <CompanyModelFields company={f.company} model={f.model} autoFocus={!known} onChange={(v) => setF({ ...f, ...v })}
                    className="grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" />
            </div>

            {(hasMarks || withCount) && (
                <div>
                    <div className="grid gap-2 mb-1.5 text-[13px] font-medium text-ink-2" style={columns} aria-hidden="true">
                        {spec.has_mark && <span>Mark</span>}{spec.has_quality && <span>Quality</span>}
                        {withCount && <span className={hasMarks ? 'text-center' : undefined}>Pieces</span>}{withCount && <span>Cost ₹</span>}
                    </div>
                    <div className="space-y-2">
                        {lines.map((_, i) => (
                            <div key={i} className="grid gap-2" style={columns}>
                                {spec.has_mark && box(i, 'mark', 'Mark', { list: 'marks-list', placeholder: 'No mark', autoFocus: i > 0 || known })}
                                {spec.has_quality && box(i, 'quality', 'Quality', { list: 'qualities-list', placeholder: 'Quality', autoFocus: !spec.has_mark && (i > 0 || known) })}
                                {withCount && box(i, 'count', 'Pieces', { inputMode: 'numeric', placeholder: '0', className: cn('tabular-nums', hasMarks && 'px-1 text-center') })}
                                {withCount && box(i, 'cost', 'Cost per piece', { inputMode: 'decimal', placeholder: '0', className: 'tabular-nums' })}
                            </div>
                        ))}
                    </div>
                    <datalist id="marks-list">{meta?.marks?.map((m) => <option key={m} value={m} />)}</datalist>
                    <datalist id="qualities-list">{meta?.qualities?.map((m) => <option key={m} value={m} />)}</datalist>
                    {hasMarks && (
                        <button type="button" onClick={() => setTyped((all) => [...all, emptyLine])}
                            className="mt-1 -ml-1 px-1 h-10 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:text-foreground active:opacity-60">
                            <Plus size={16} aria-hidden="true" /> Add mark
                        </button>
                    )}
                </div>
            )}

            <div className="border-t border-border">
                <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
                    className="w-full h-11 flex items-center justify-between text-sm text-ink-2 hover:text-foreground active:opacity-60">
                    <span>Selling price and low limit <span className="text-muted-foreground">(optional)</span></span>
                    <ChevronDown size={17} aria-hidden="true" className={cn('text-muted-foreground transition-transform duration-200', more && 'rotate-180')} />
                </button>
                <Fold open={more} className="space-y-4 pt-1">
                    {qualities.map(([key, quality], i) => (
                        <QualityPrice key={i} title={['Selling price', quality].filter(Boolean).join(', ')} value={prices[key]}
                            part={{ company: f.company.trim(), model_name: f.model.trim(), part_type: f.part_type, quality }}
                            onChange={(v) => setPrices((all) => ({ ...all, [key]: v }))} />
                    ))}
                    <p className="text-xs text-muted-foreground">One price for every mark of this model{spec.has_quality ? ' and quality' : ''}.</p>
                    <Field label="Low limit" hint={`Warns when ${hasMarks ? 'a mark' : 'it'} has this many pieces or fewer. 0 = no warning.`}>
                        <Input value={f.low_limit} onChange={(e) => setF({ ...f, low_limit: e.target.value.replace(/\D/g, '') })} inputMode="numeric" placeholder="0" className="w-24 block" />
                    </Field>
                </Fold>
            </div>

            <SaveBar inPopup className="!mt-0 pt-2">
                <Hint>{wrong}</Hint>
                <div className="flex gap-2">
                    {onCancel && <Button variant="outline" className="flex-1 h-10" onClick={onCancel}>Back</Button>}
                    <Button loading={save.isPending} className="flex-1 h-10" disabled={!!wrong || save.isPending} onClick={() => save.mutate()}>
                        {toSave.length > 1 ? `Save ${toSave.length} parts` : 'Save part'}
                    </Button>
                </div>
            </SaveBar>
        </div>
    );
}
