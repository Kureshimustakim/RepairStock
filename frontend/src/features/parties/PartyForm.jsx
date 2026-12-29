import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Field } from '@/shared/components';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { askConfirm } from '@/shared/lib/confirm';
import { useFixOpening, useSaveParty, useToggleActive } from '@/features/parties/api';

/** Add (with opening balance) or edit a retailer or supplier. */
export default function PartyForm({ open, onOpenChange, type, party, onSaved }) {
    const [f, setF] = useState({ name: '', owner: '', mobile: '', address: '', opening: '' });
    const [fix, setFix] = useState('');
    useEffect(() => {
        if (open) {
            setF({ name: party?.name || '', owner: party?.owner_name || '', mobile: party?.mobile || '', address: party?.address || '', opening: '' });
            setFix(party ? paiseToInput(party.opening_balance || 0) : '');
        }
    }, [open, party]);
    const save = useSaveParty(type, party, (p) => { onOpenChange(false); onSaved?.(p); });
    // The opening balance is only given when adding; later it is corrected below.
    // Owner name: retailers only (optional).
    const isRetailer = type === 'retailer';
    const details = { name: f.name, ...(isRetailer && { owner_name: f.owner }), mobile: f.mobile, address: f.address };
    const body = () => (party ? details : { ...details, opening_balance: toPaise(f.opening) });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const fixPaise = toPaise(fix);
    const fixOpening = useFixOpening(type, party, () => onOpenChange(false));
    const inactive = party?.active === false;
    const setActive = useToggleActive(type, party, () => onOpenChange(false));
    const askFix = async () => (await askConfirm({
        title: 'Correct the opening balance?',
        message: `From ${rupee(party.opening_balance || 0)} to ${rupee(fixPaise)}. A correction for the difference is added to the ledger; the old entry stays.`,
        confirmText: 'Correct', danger: false,
    })) && fixOpening.mutate(fixPaise);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>{party ? 'Edit' : 'New'} {type}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    {/* Retailer: shop and owner side by side; supplier: just the name */}
                    {isRetailer ? (
                        <div className="grid grid-cols-2 gap-2.5">
                            <Field label="Shop name"><Input value={f.name} onChange={set('name')} autoFocus /></Field>
                            <Field label="Owner (optional)"><Input value={f.owner} onChange={set('owner')} /></Field>
                        </div>
                    ) : <Field label="Name"><Input value={f.name} onChange={set('name')} autoFocus /></Field>}
                    <div className="grid grid-cols-2 gap-2.5">
                        <Field label="Mobile"><Input value={f.mobile} onChange={set('mobile')} inputMode="tel" /></Field>
                        <Field label="Address"><Input value={f.address} onChange={set('address')} /></Field>
                    </div>
                    {!party && (
                        <Field label="Opening balance" hint={isRetailer ? 'What they already owe you.' : 'What you already owe them.'}>
                            <AmountInput value={f.opening} onChange={(v) => setF({ ...f, opening: v })} />
                        </Field>
                    )}
                    <Button loading={save.isPending} className="w-full" disabled={!f.name.trim() || Number.isNaN(toPaise(f.opening)) || save.isPending} onClick={() => save.mutate(body())}>Save</Button>
                    {party && (
                        <div className="border-t border-border pt-3 mt-1 space-y-3">
                            <Field label="Opening balance" hint="Wrong? Correct it. The old entry stays in the ledger.">
                                <div className="flex gap-2">
                                    <AmountInput value={fix} onChange={setFix} />
                                    <Button loading={fixOpening.isPending} variant="outline" onClick={askFix}
                                        disabled={Number.isNaN(fixPaise) || fixPaise === (party.opening_balance || 0) || fixOpening.isPending}>Correct</Button>
                                </div>
                            </Field>
                            <div>
                                <Button loading={setActive.isPending} variant="outline" className="w-full" disabled={setActive.isPending || (!inactive && party.balance !== 0)}
                                    onClick={() => setActive.mutate()}>{inactive ? 'Make active again' : 'Make inactive'}</Button>
                                <p className="text-xs text-muted-foreground mt-1">
                                    {!inactive && party.balance !== 0 ? 'Balance must be zero first. ' : ''}Hidden from lists; the ledger stays.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
