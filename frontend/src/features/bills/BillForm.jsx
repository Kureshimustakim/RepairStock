import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, ChooseButton, Card, Chip, Field, Fold, Hint, ModeToggle, PageHeader, QtyStepper, SaveBar } from '@/shared/components';
import { PartPicker, PartyPicker } from '@/shared/components/pickers';
import { paiseToInput, partyName, rupee, toPaise } from '@/shared/lib/format';
import { getErrorMessage } from '@/shared/lib/errors';
import { fetchRetailerPrice, useSaveBill } from '@/features/bills/api';
import { billBody, billSums, priceMissing } from '@/features/bills/billSums';
import { fetchParty } from '@/features/parties/api';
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
    // Opened from a retailer / supplier page: show them at once (the page passes them
    // along), then load them again below for the balance right now.
    const passed = useLocation().state?.party;
    const [party, setParty] = useState(() => (passed && passed.id === params.get('party') ? passed : null));
    const [partyPicker, setPartyPicker] = useState(false);
    const [partPicker, setPartPicker] = useState(false);
    const [lines, setLines] = useState([]);
    const [paid, setPaid] = useState('');
    const [mode, setMode] = useState('cash');
    const [billRef, setBillRef] = useState('');

    useEffect(() => {
        const id = params.get('party');
        if (id) fetchParty(partyType, id).then(setParty).catch((e) => toast.error(getErrorMessage(e, 'Could not load the retailer or supplier')));
        else setPartyPicker(true);
    }, [params, partyType]);

    // Parts chosen in the picker (each with its quantity), with the usual price filled in.
    const addLines = async (picked) => {
        const fresh = picked.filter(({ row }) => !lines.some((l) => l.row.id === row.id));
        const added = await Promise.all(fresh.map(async ({ row, qty }) => {
            let price = '';
            if (isSale) {
                const p = await fetchRetailerPrice(row.id);
                price = paiseToInput(p.part);
            } else {
                price = paiseToInput(row.avg_cost);
            }
            return { row, qty, price };
        }));
        setLines((ls) => [...ls, ...added.filter((a) => !ls.some((l) => l.row.id === a.row.id))]);
    };
    const setLine = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
    const { total, paidPaise, valid } = billSums({ lines, paid, party, isSale });

    // What is still missing or wrong, top to bottom of the form
    const missing = valid ? '' : !party ? `Choose the ${partyType} to save.`
        : !lines.length ? 'Add the parts to save.'
            : lines.some((l) => !(Number(l.qty) > 0)) ? 'Enter how many pieces of each part.'
                : lines.some((l) => priceMissing(l) || Number.isNaN(toPaise(l.price))) ? `Enter the ${isSale ? 'rate' : 'cost'} of every part.`
                    : isSale && lines.some((l) => Number(l.qty) > l.row.count) ? 'A part has more pieces than you have in stock.' : 'Check the amount paid now.';

    const save = useSaveBill(kind, (b) => navigate(`/${isSale ? 'sales' : 'purchases'}/${b.id}?new=1`, { replace: true }));

    return (
        <div className="max-w-3xl mx-auto lg:max-w-none">
            <PageHeader title={isSale ? 'New sale' : 'New purchase'} subtitle={isSale ? 'Parts sold to a retailer' : 'Parts bought from a supplier'} back />
            {/* Computer: party and parts on the left, total and Save always visible on the right */}
            <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 lg:items-start">
            <div className="space-y-4">
            <Card>
                <Field label={isSale ? 'Retailer' : 'Supplier'}>
                    <ChooseButton value={partyName(party)} hint={party && `Balance ${rupee(party.balance)}`} onClick={() => setPartyPicker(true)} />
                </Field>
                {!isSale && <Field label="Supplier bill no. (optional)" className="mt-3"><Input value={billRef} onChange={(e) => setBillRef(e.target.value)} /></Field>}
            </Card>

            <Card title="Parts" action={<Button size="sm" variant="outline" onClick={() => setPartPicker(true)}><Plus aria-hidden="true" /> Add parts</Button>}>
                {lines.length === 0 ? <p className="text-sm text-muted-foreground">Tap "Add parts" and choose all the parts at once.</p> : (
                    <div className="space-y-3">
                        {lines.map((l, i) => (
                            <div key={l.row.id} className="border-b border-border pb-3 last:border-0">
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="font-medium truncate">{l.row.label}</p>
                                        <p className={`text-xs ${isSale && Number(l.qty) > l.row.count ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>{l.row.count} in stock</p>
                                    </div>
                                    <button aria-label="Remove" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="pressable w-9 h-9 -mt-1.5 -mr-2 flex-shrink-0 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-muted active:bg-muted"><Trash2 size={16} /></button>
                                </div>
                                <div className="grid grid-cols-[auto_1fr_auto] gap-2 items-center mt-2">
                                    <QtyStepper value={l.qty} onChange={(v) => setLine(i, 'qty', v)} max={isSale ? l.row.count : undefined} />
                                    <AmountInput value={l.price} onChange={(v) => setLine(i, 'price', v)} aria-label={isSale ? 'Rate' : 'Cost per piece'} placeholder={isSale ? 'Rate' : 'Cost / piece'} />
                                    <span className="font-medium tabular-nums w-20 lg:w-24 text-right">{rupee((Number(l.qty) || 0) * (toPaise(l.price) || 0))}</span>
                                </div>
                                <Hint tone="error">{priceMissing(l) && (isSale ? 'Enter the rate (no price in the price list)' : 'Enter the cost per piece')}</Hint>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
            </div>

            <div className="space-y-4 lg:sticky lg:top-0">
            <Card>
                <div className="flex justify-between items-center mb-4"><span className="font-semibold">Total</span><span className="text-[26px] leading-8 font-bold tabular-nums tracking-[-0.02em]">{rupee(total)}</span></div>
                <Field label="Paid now" hint="The rest goes to the balance.">
                    <AmountInput value={paid} onChange={setPaid} />
                    {total > 0 && <Chip className="mt-2" active={paidPaise === total} onClick={() => setPaid(paiseToInput(total))}>Paid in full</Chip>}
                </Field>
                <Fold open={paidPaise > 0} className="pt-3"><ModeToggle value={mode} onChange={setMode} /></Fold>
                <Hint tone="error">{paidPaise > total && 'Paid now is more than the total.'}</Hint>
            </Card>
            <SaveBar onPage className="lg:static lg:mx-0 lg:p-0 lg:bg-none">
                <Hint>{!save.isPending && missing}</Hint>
                <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!valid || save.isPending} onClick={async () => { if (isSale || await confirmBalance(mode, paidPaise)) save.mutate(billBody({ isSale, party, lines, paidPaise, mode, billRef })); }}>Save {isSale ? 'bill' : 'purchase'}{total > 0 ? ` · ${rupee(total)}` : ''}</Button>
            </SaveBar>
            </div>
            </div>

            <PartyPicker open={partyPicker} onOpenChange={setPartyPicker} type={partyType} onPick={setParty} />
            <PartPicker open={partPicker} onOpenChange={setPartPicker} multi onPickMany={addLines} taken={lines.map((l) => l.row.id)}
                limitToStock={isSale} inStockOnly={isSale} allowNew={!isSale} title={isSale ? 'Choose parts' : 'Parts bought'} />
        </div>
    );
}
