import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Field } from '@/shared/components';
import { post, put } from '@/shared/api/client';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { askConfirm } from '@/shared/lib/confirm';
import { useSave } from '@/shared/api/queries';

/** Add (with opening balance) or edit a retailer or supplier. */
export default function PartyForm({ open, onOpenChange, type, party, onSaved }) {
    const [f, setF] = useState({ name: '', mobile: '', address: '', opening: '' });
    const [fix, setFix] = useState('');
    useEffect(() => {
        if (open) {
            setF({ name: party?.name || '', mobile: party?.mobile || '', address: party?.address || '', opening: '' });
            setFix(party ? paiseToInput(party.opening_balance || 0) : '');
        }
    }, [open, party]);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const save = useSave(() => (party
        ? put(`${path}/${party.id}`, { name: f.name, mobile: f.mobile, address: f.address })
        : post(path, { name: f.name, mobile: f.mobile, address: f.address, opening_balance: toPaise(f.opening) })), {
        success: 'Saved',
        onDone: (p) => { onOpenChange(false); onSaved?.(p); },
    });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const fixPaise = toPaise(fix);
    const fixOpening = useSave(() => put(`${path}/${party.id}/opening`, { opening_balance: fixPaise }), {
        success: 'Opening balance corrected', onDone: () => onOpenChange(false),
    });
    const inactive = party?.active === false;
    const setActive = useSave(() => put(`${path}/${party.id}/active`, { active: inactive }), {
        success: inactive ? 'Active again' : 'Made inactive', onDone: () => onOpenChange(false),
    });
    const askFix = async () => (await askConfirm({
        title: 'Correct the opening balance?',
        message: `From ${rupee(party.opening_balance || 0)} to ${rupee(fixPaise)}. A correction for the difference is added to the ledger; the old entry stays.`,
        confirmText: 'Correct', danger: false,
    })) && fixOpening.mutate();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader><DialogTitle>{party ? 'Edit' : 'New'} {type}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <Field label={type === 'retailer' ? 'Shop name' : 'Name'}><Input value={f.name} onChange={set('name')} className="h-10" autoFocus /></Field>
                    <Field label="Mobile"><Input value={f.mobile} onChange={set('mobile')} inputMode="tel" className="h-10" /></Field>
                    <Field label="Address"><Input value={f.address} onChange={set('address')} className="h-10" /></Field>
                    {!party && (
                        <Field label="Opening balance" hint={type === 'retailer' ? 'What this retailer already owes you.' : 'What you already owe this supplier.'}>
                            <AmountInput value={f.opening} onChange={(v) => setF({ ...f, opening: v })} />
                        </Field>
                    )}
                    <Button loading={save.isPending} className="w-full h-10" disabled={!f.name.trim() || Number.isNaN(toPaise(f.opening)) || save.isPending} onClick={() => save.mutate()}>Save</Button>
                    {party && (
                        <div className="border-t border-border pt-4 mt-2 space-y-3">
                            <Field label="Opening balance" hint="Entered wrong? Correct it here. The ledger keeps the old entry and adds a correction.">
                                <div className="flex gap-2">
                                    <AmountInput value={fix} onChange={setFix} />
                                    <Button loading={fixOpening.isPending} variant="outline" className="h-10" onClick={askFix}
                                        disabled={Number.isNaN(fixPaise) || fixPaise === (party.opening_balance || 0) || fixOpening.isPending}>Correct</Button>
                                </div>
                            </Field>
                            <div>
                                <Button loading={setActive.isPending} variant="outline" className="w-full h-10" disabled={setActive.isPending || (!inactive && party.balance !== 0)}
                                    onClick={() => setActive.mutate()}>{inactive ? 'Make active again' : 'Make inactive'}</Button>
                                <p className="text-xs text-muted-foreground mt-1">
                                    {!inactive && party.balance !== 0 ? 'The balance must be zero before making it inactive. ' : ''}
                                    Inactive {type}s are hidden from lists and pickers. Their ledger stays.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
