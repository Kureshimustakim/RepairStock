import { AmountInput } from '@/shared/components';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';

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
    const columns = 'grid grid-cols-[3.5rem_1fr_1fr_3.75rem] sm:grid-cols-[4.5rem_1fr_1fr_4.5rem] gap-1.5 sm:gap-2';
    const row = (label, partKey, fitKey) => (
        <div className={cn(columns, 'items-center')}>
            <span className="text-sm font-medium">{label}</span>
            <AmountInput value={value[partKey]} onChange={set(partKey)} placeholder="Part" aria-label={`${label} part price`} className="pr-2" />
            <AmountInput value={value[fitKey]} onChange={set(fitKey)} placeholder="Fitting" aria-label={`${label} fitting`} className="pr-2" />
            <span className="text-sm font-semibold tabular-nums text-right">{total(value[partKey], value[fitKey])}</span>
        </div>
    );
    return (
        <div className="space-y-2">
            <div className={cn(columns, 'text-xs text-muted-foreground')}>
                <span /><span>Part price</span><span>Fitting</span><span className="text-right">Total</span>
            </div>
            {row('Retailer', 'rp', 'rf')}
            {row('Direct', 'dp', 'df')}
        </div>
    );
}
