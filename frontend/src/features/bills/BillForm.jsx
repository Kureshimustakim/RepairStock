import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Card, Field, ModeToggle, PageHeader, QtyStepper, SaveBar } from '@/shared/components';
import { PartPicker, PartyPicker } from '@/shared/components/pickers';
import { get, post } from '@/shared/api/client';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { useSave } from '@/shared/api/queries';
import { confirmBalance } from '@/shared/lib/money';

/**
 * One bill, several parts. kind = "sale" (to a retailer, at the retailer
 * part price) or "purchase" (from a supplier, cost per piece).
 */
export default function BillForm({ kind }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const isSale = kind === 'sale';
    const partyType = isSale ? 'retailer' : 'supplier';
    const [party, setParty] = useState(null);
    const [partyPicker, setPartyPicker] = useState(false);
    const [partPicker, setPartPicker] = useState(false);
    const [lines, setLines] = useState([]);
    const [paid, setPaid] = useState('');
    const [mode, setMode] = useState('cash');
    const [billRef, setBillRef] = useState('');

    useEffect(() => {
        const id = params.get('party');
        if (id) get(`/${partyType}s/${id}`).then(setParty).catch(() => {});
        else setPartyPicker(true);
    }, [params, partyType]);

    // Parts ticked in the picker (each with its quantity), with the usual price filled in.
    const addLines = async (picked) => {
        const fresh = picked.filter(({ row }) => !lines.some((l) => l.row.id === row.id));
        const added = await Promise.all(fresh.map(async ({ row, qty }) => {
            let price = '';
            if (isSale) {
                const p = await get(`/catalog/stock/${row.id}/price`, { customer_type: 'retailer' }).catch(() => ({}));
                price = paiseToInput(p.part);
            } else {
                price = paiseToInput(row.avg_cost);
            }
            return { row, qty, price };
        }));
        setLines((ls) => [...ls, ...added.filter((a) => !ls.some((l) => l.row.id === a.row.id))]);
    };
    const setLine = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
    const total = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (toPaise(l.price) || 0), 0);
    const paidPaise = toPaise(paid);
    // An empty rate / cost must be typed (0 is allowed if typed), never saved as Rs 0 by accident.
    const priceMissing = (l) => String(l.price ?? '').trim() === '';
    const valid = party && lines.length > 0 && lines.every((l) => Number(l.qty) > 0 && !priceMissing(l) && !Number.isNaN(toPaise(l.price)))
        && !Number.isNaN(paidPaise) && paidPaise <= total
        && (!isSale || lines.every((l) => Number(l.qty) <= l.row.count));

    const save = useSave(() => post(isSale ? '/sales' : '/purchases', {
        [isSale ? 'retailer_id' : 'supplier_id']: party.id,
        lines: lines.map((l) => ({ stock_id: l.row.id, qty: Number(l.qty), [isSale ? 'rate' : 'cost']: toPaise(l.price) })),
        paid_now: paidPaise, mode, ...(isSale ? {} : { bill_ref: billRef }),
    }), {
        success: (b) => `${isSale ? 'Bill' : 'Purchase'} #${b.bill_no} saved`,
        onDone: (b) => navigate(`/${isSale ? 'sales' : 'purchases'}/${b.id}?new=1`, { replace: true }),
    });

    return (
        <div className="max-w-3xl lg:max-w-none">
            <PageHeader title={isSale ? 'New sale' : 'New purchase'} subtitle={isSale ? 'Parts bill for a retailer' : 'Parts bought from a supplier'} back />
            {/* Computer: party and parts on the left, total and Save always visible on the right */}
            <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 lg:items-start">
            <div className="space-y-4">
            <Card>
                <Field label={isSale ? 'Retailer' : 'Supplier'}>
                    <button type="button" onClick={() => setPartyPicker(true)} className="w-full h-10 px-3 text-left rounded-xl border border-input bg-white flex justify-between items-center">
                        {party ? <><span className="font-medium">{party.name}</span><span className="text-sm text-muted-foreground">Balance {rupee(party.balance)}</span></> : <span className="text-muted-foreground">Choose</span>}
                    </button>
                </Field>
                {!isSale && <Field label="Supplier bill no. (optional)" className="mt-3"><Input value={billRef} onChange={(e) => setBillRef(e.target.value)} className="h-10" /></Field>}
            </Card>

            <Card title="Parts" action={<Button size="sm" variant="outline" onClick={() => setPartPicker(true)}><Plus className="w-4 h-4 mr-1" /> Add parts</Button>}>
                {lines.length === 0 ? <p className="text-sm text-muted-foreground">Tap "Add parts" and tick all the parts at once.</p> : (
                    <div className="space-y-3">
                        {lines.map((l, i) => (
                            <div key={l.row.id} className="border-b border-border pb-3 last:border-0">
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="font-medium truncate">{l.row.label}</p>
                                        <p className={`text-xs ${isSale && Number(l.qty) > l.row.count ? 'text-red-700 font-medium' : 'text-muted-foreground'}`}>{l.row.count} in stock</p>
                                    </div>
                                    <button aria-label="Remove" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="p-1.5 text-muted-foreground hover:text-destructive"><Trash2 size={16} /></button>
                                </div>
                                <div className="grid grid-cols-[auto_1fr_auto] gap-2 items-center mt-2">
                                    <QtyStepper value={l.qty} onChange={(v) => setLine(i, 'qty', v)} max={isSale ? l.row.count : undefined} />
                                    <AmountInput value={l.price} onChange={(v) => setLine(i, 'price', v)} aria-label={isSale ? 'Rate' : 'Cost per piece'} placeholder={isSale ? 'Rate' : 'Cost / piece'} />
                                    <span className="font-medium tabular-nums w-20 lg:w-24 text-right">{rupee((Number(l.qty) || 0) * (toPaise(l.price) || 0))}</span>
                                </div>
                                {priceMissing(l) && <p className="text-xs text-red-700 mt-1">{isSale ? 'Enter the rate (no price in the price list)' : 'Enter the cost per piece'}</p>}
                            </div>
                        ))}
                    </div>
                )}
            </Card>
            </div>

            <div className="space-y-4 lg:sticky lg:top-0">
            <Card>
                <div className="flex justify-between items-center mb-4"><span className="font-semibold">Total</span><span className="text-2xl font-bold tabular-nums">{rupee(total)}</span></div>
                <Field label="Paid now" hint="The rest goes to the balance.">
                    <AmountInput value={paid} onChange={setPaid} />
                    {total > 0 && <button type="button" className="text-xs text-primary font-medium mt-1" onClick={() => setPaid(paiseToInput(total))}>Paid in full</button>}
                </Field>
                {paidPaise > 0 && <div className="mt-3"><ModeToggle value={mode} onChange={setMode} /></div>}
                {paidPaise > total && <p className="text-sm text-red-700 mt-2">Paid now is more than the total.</p>}
            </Card>
            <SaveBar onPage className="lg:static lg:mx-0 lg:p-0 lg:bg-none">
                <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!valid || save.isPending} onClick={async () => { if (isSale || await confirmBalance(mode, paidPaise)) save.mutate(); }}>Save {isSale ? 'bill' : 'purchase'}{total > 0 ? ` · ${rupee(total)}` : ''}</Button>
            </SaveBar>
            </div>
            </div>

            <PartyPicker open={partyPicker} onOpenChange={setPartyPicker} type={partyType} onPick={setParty} />
            <PartPicker open={partPicker} onOpenChange={setPartPicker} multi onPickMany={addLines} taken={lines.map((l) => l.row.id)}
                limitToStock={isSale} inStockOnly={isSale} allowNew={!isSale} title={isSale ? 'Choose parts' : 'Parts bought'} />
        </div>
    );
}
