import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Card, Field, ModeToggle, PageHeader, SaveBar } from '@/shared/components';
import { PartyPicker } from '@/shared/components/pickers';
import { get, post } from '@/shared/api/client';
import { rupee, toPaise } from '@/shared/lib/format';
import { useSave, useShop } from '@/shared/api/queries';
import { accountMessage, openWhatsApp } from '@/shared/lib/whatsapp';
import { confirmBalance } from '@/shared/lib/money';

/** Retailer pays any amount (part or full), or the owner pays a supplier. */
export default function ReceivePayment({ type }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const { data: shop } = useShop();
    const [party, setParty] = useState(null);
    const [picker, setPicker] = useState(false);
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('cash');
    const [note, setNote] = useState('');
    const [done, setDone] = useState(null);
    const isRetailer = type === 'retailer';

    useEffect(() => {
        const id = params.get('party');
        if (id) get(`${isRetailer ? '/retailers' : '/suppliers'}/${id}`).then(setParty).catch(() => {});
        else setPicker(true);
    }, [params, isRetailer]);

    const save = useSave(() => post(isRetailer ? '/payments/receive' : '/payments/pay-supplier', { party_id: party.id, amount: toPaise(amount), mode, note }), {
        success: 'Payment saved', onDone: setDone,
    });
    const paise = toPaise(amount);

    if (done) {
        return (
            <div className="max-w-md">
                <PageHeader title="Payment saved" back />
                <Card>
                    <p className="text-lg"><b>{rupee(done.payment.amount)}</b> {isRetailer ? 'received from' : 'paid to'} <b>{done.party.name}</b> by {mode === 'gpay' ? 'GPay' : 'Cash'}.</p>
                    <p className="text-sm text-muted-foreground mt-1">Balance: {rupee(done.balance_before)} → <b>{rupee(done.balance_after)}</b></p>
                    <div className="grid gap-2 mt-4">
                        {isRetailer && (
                            <Button disabled={!done.party.mobile} onClick={() => openWhatsApp(done.party.mobile, accountMessage({
                                retailerName: done.party.name, title: 'Payment received', shop,
                                entries: [], paidNow: done.payment.amount, previous: done.balance_before, outstanding: done.balance_after,
                            }))}><MessageCircle className="w-4 h-4 mr-1" /> Send on WhatsApp</Button>
                        )}
                        <Button variant="outline" onClick={() => navigate(`${isRetailer ? '/retailers' : '/suppliers'}/${done.party.id}`, { replace: true })}>Open ledger</Button>
                    </div>
                </Card>
            </div>
        );
    }

    return (
        <div className="max-w-md">
            <PageHeader title={isRetailer ? 'Receive payment' : 'Pay supplier'} back />
            <Card>
                <div className="space-y-3 lg:space-y-4">
                    <Field label={isRetailer ? 'Retailer' : 'Supplier'}>
                        <button type="button" onClick={() => setPicker(true)} className="w-full h-10 px-3 text-left rounded-xl border border-input bg-white flex justify-between items-center">
                            {party ? <><span className="font-medium">{party.name}</span><span className="text-sm text-muted-foreground">Balance {rupee(party.balance)}</span></> : <span className="text-muted-foreground">Choose</span>}
                        </button>
                    </Field>
                    <Field label="Amount">
                        <AmountInput value={amount} onChange={setAmount} autoFocus />
                        {party && party.balance > 0 && (
                            <button type="button" className="text-xs text-primary font-medium mt-1" onClick={() => setAmount(String(party.balance / 100))}>Full balance {rupee(party.balance)}</button>
                        )}
                    </Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} className="h-10" /></Field>
                    <SaveBar>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!party || !(paise > 0) || save.isPending} onClick={async () => { if (isRetailer || await confirmBalance(mode, paise)) save.mutate(); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                    </SaveBar>
                </div>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type={type} onPick={setParty} />
        </div>
    );
}
