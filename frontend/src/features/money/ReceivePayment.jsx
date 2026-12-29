import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, ChooseButton, Card, Chip, Field, Fold, Hint, ModeToggle, PageHeader, SaveBar, SavedMark } from '@/shared/components';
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
            <div className="max-w-lg mx-auto">
                <PageHeader title="Payment saved" back />
                <Card className="text-center pt-6">
                    <SavedMark className="w-16 h-16 mx-auto" />
                    <p className="mt-4 text-[32px] leading-10 font-bold tabular-nums tracking-[-0.025em]">{rupee(done.payment.amount)}</p>
                    <p className="text-[15px] text-ink-2">{isRetailer ? 'received from' : 'paid to'} <b className="font-semibold text-foreground">{done.party.name}</b> by {mode === 'gpay' ? 'GPay' : 'Cash'}</p>
                    <p className="mt-4 rounded-xl bg-muted px-3.5 py-2.5 flex justify-between text-sm tabular-nums"><span className="text-muted-foreground">Balance</span><span>{rupee(done.balance_before)} → <b className="font-semibold">{rupee(done.balance_after)}</b></span></p>
                    <div className="grid gap-2 mt-4">
                        {isRetailer && (
                            <Button className="h-10" disabled={!done.party.mobile} onClick={() => openWhatsApp(done.party.mobile, accountMessage({
                                retailerName: done.party.name, title: 'Payment received', shop,
                                entries: [], paidNow: done.payment.amount, previous: done.balance_before, outstanding: done.balance_after,
                            }))}><MessageCircle aria-hidden="true" /> Send on WhatsApp</Button>
                        )}
                        <Button variant="outline" className="h-10" onClick={() => navigate(`${isRetailer ? '/retailers' : '/suppliers'}/${done.party.id}`, { replace: true })}>Open ledger</Button>
                    </div>
                </Card>
            </div>
        );
    }

    return (
        <div className="max-w-lg mx-auto">
            <PageHeader title={isRetailer ? 'Receive payment' : 'Pay supplier'} back />
            <Card>
                <div className="space-y-3 lg:space-y-4">
                    <Field label={isRetailer ? 'Retailer' : 'Supplier'}>
                        <ChooseButton value={partyName(party)} hint={party && `Balance ${rupee(party.balance)}`} onClick={() => setPicker(true)} />
                    </Field>
                    <Field label="Amount">
                        <AmountInput value={amount} onChange={setAmount} autoFocus />
                        <Fold open={party?.balance > 0} className="pt-2">
                            <Chip className="tabular-nums" active={paise === party?.balance} onClick={() => setAmount(String(party.balance / 100))}>Full balance {rupee(party?.balance)}</Chip>
                        </Fold>
                    </Field>
                    <ModeToggle value={mode} onChange={setMode} />
                    <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                    <SaveBar>
                        {/* A turned-off Save says what is missing */}
                        <Hint>{!save.isPending && (!party && !params.get('party') ? `Choose the ${isRetailer ? 'retailer' : 'supplier'} to save.` : !(paise > 0) && 'Enter the amount to save.')}</Hint>
                        <Button loading={save.isPending} className="w-full h-11 text-[15px]" disabled={!party || !(paise > 0) || save.isPending} onClick={async () => { if (isRetailer || await confirmBalance(mode, paise)) save.mutate({ party_id: party.id, amount: paise, mode, note }); }}>
                            Save {paise > 0 ? rupee(paise) : ''}
                        </Button>
                    </SaveBar>
                </div>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type={type} onPick={setParty} />
        </div>
    );
}
