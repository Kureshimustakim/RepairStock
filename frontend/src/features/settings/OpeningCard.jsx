import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { AmountInput, Field } from '@/shared/components';
import { paiseToInput, toPaise } from '@/shared/lib/format';
import { useOpeningBalances, useSaveOpening } from '@/features/settings/api';

export function OpeningCard() {
    const { data } = useOpeningBalances();
    const [f, setF] = useState(null);
    useEffect(() => { if (data && !f) setF({ cash: paiseToInput(data.cash), gpay: paiseToInput(data.gpay) }); }, [data, f]);
    const save = useSaveOpening();
    if (!f) return null;
    return (
        <div>
            <p className="text-xs text-muted-foreground mb-3">Money in hand on the day you start using the app. Supplier balances go in when you add each supplier (Suppliers → Add → Opening balance), or by importing the suppliers file above.</p>
            {data.locked && <p className="text-xs text-warning bg-warning-soft border border-warning/25 rounded-lg p-2 mb-3">You already have entries, so a change here is saved as a correction for the difference. The first opening entry stays in the history.</p>}
            <div className="grid grid-cols-2 gap-3">
                <Field label="Opening Cash"><AmountInput value={f.cash} onChange={(v) => setF({ ...f, cash: v })} /></Field>
                <Field label="Opening GPay"><AmountInput value={f.gpay} onChange={(v) => setF({ ...f, gpay: v })} /></Field>
            </div>
            <Button loading={save.isPending} className="w-full mt-4" variant="outline" disabled={Number.isNaN(toPaise(f.cash)) || Number.isNaN(toPaise(f.gpay)) || save.isPending} onClick={() => save.mutate({ cash: toPaise(f.cash), gpay: toPaise(f.gpay) })}>Save opening balances</Button>
            <Link to="/suppliers" className="block text-center text-sm text-primary font-medium mt-3">Open suppliers</Link>
        </div>
    );
}
