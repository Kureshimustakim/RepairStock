import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, ChooseButton, Card, Field, ModeToggle, PageHeader, SaveBar } from '@/shared/components';
import { PartyPicker } from '@/shared/components/pickers';
import { partyName, rupee, toPaise } from '@/shared/lib/format';
import { getErrorMessage } from '@/shared/lib/errors';
import { useShop } from '@/shared/api/queries';
import { usePartyPayment } from '@/features/money/api';
import { fetchParty } from '@/features/parties/api';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import { confirmBalance } from '@/shared/lib/money';

/** Retailer pays any amount (part or full), or the owner pays a supplier. */
export default function ReceivePayment({ type }) {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const { data: shop } = useShop();
    // Opened from a retailer / supplier page: show them at once (the page passes them
    // along), then load them again below for the balance right now.
    const passed = useLocation().state?.party;
    const [party, setParty] = useState(() => (passed && passed.id === params.get('party') ? passed : null));
    const [picker, setPicker] = useState(false);
    const [amount, setAmount] = useState('');
    const [mode, setMode] = useState('cash');
    const [note, setNote] = useState('');
    const [done, setDone] = useState(null);
    const isRetailer = type === 'retailer';

    useEffect(() => {
        const id = params.get('party');
        if (id) fetchParty(type, id).then(setParty).catch((e) => toast.error(getErrorMessage(e, 'Could not load the retailer or supplier')));
        else setPicker(true);
    }, [params, type]);

    const save = usePartyPayment(type, setDone);
    const paise = toPaise(amount);

    if (done) {
        return (
            <div className="max-w-md">
                <PageHeader title="Payment saved" back />
                <Card>
                    <p className="text-lg leading-snug"><b className="tabular-nums">{rupee(done.payment.amount)}</b> {isRetailer ? 'received from' : 'paid to'} <b>{done.party.name}</b> by {mode === 'gpay' ? 'GPay' : 'Cash'}.</p>
                    <p className="text-sm text-ink-2 mt-1.5 tabular-nums">Balance {rupee(done.balance_before)} → <b className="text-foreground">{rupee(done.balance_after)}</b></p>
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
                        <ChooseButton value={partyName(party)} hint={party && `Balance ${rupee(party.balance)}`} onClick={() => setPicker(true)} />
                    </Field>
                    <Field label="Amount">
                        <AmountInput value={amount} onChange={setAmount} autoFocus />
                        {party && party.balance > 0 && (
                            <button type="button" className="pressable mt-2 h-8 px-3 rounded-full bg-primary-soft text-primary text-[13px] font-medium tabular-nums hover:bg-primary/15"
                                onClick={() => setAmount(String(party.balance / 100))}>Full balance {rupee(party.balance)}</button>
                        )}
                    </Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                    <SaveBar>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!party || !(paise > 0) || save.isPending} onClick={async () => { if (isRetailer || await confirmBalance(mode, paise)) save.mutate({ party_id: party.id, amount: paise, mode, note }); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                        {/* A turned-off Save says what is missing */}
                        {!save.isPending && (!party || !(paise > 0)) && (
                            <p className="text-[13px] text-muted-foreground text-center mt-2">{!party ? `Choose the ${isRetailer ? 'retailer' : 'supplier'} to save.` : 'Enter the amount to save.'}</p>
                        )}
                    </SaveBar>
                </div>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type={type} onPick={setParty} />
        </div>
    );
}
