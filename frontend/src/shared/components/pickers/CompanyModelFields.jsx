import { useQuery } from '@tanstack/react-query';
import { Input } from '@/shared/ui/input';
import { Field } from '@/shared/components';
import { get } from '@/shared/api/client';
import { useMeta } from '@/shared/api/queries';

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
                    placeholder="e.g. Vivo" className="h-10" disabled={disabled} autoFocus={autoFocus} />
                <datalist id="companies-list">{meta?.companies?.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Model">
                <Input value={model} onChange={(e) => onChange({ company, model: e.target.value })} list="models-list"
                    placeholder="e.g. Y200" className="h-10" disabled={disabled} />
                <datalist id="models-list">{models.map((m) => <option key={m.id} value={m.model} />)}</datalist>
            </Field>
        </div>
    );
}

// ---------- selling price boxes (retailer / direct, part + fitting) ----------
