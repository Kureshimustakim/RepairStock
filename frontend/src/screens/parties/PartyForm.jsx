import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AmountInput, Field } from '../../components/common';
import { post, put } from '../../lib/api';
import { toPaise } from '../../lib/format';
import { useSave } from '../../lib/queries';

/** Add (with opening balance) or edit a retailer or supplier. */
export default function PartyForm({ open, onOpenChange, type, party, onSaved }) {
    const [f, setF] = useState({ name: '', mobile: '', address: '', opening: '' });
    useEffect(() => {
        if (open) setF({ name: party?.name || '', mobile: party?.mobile || '', address: party?.address || '', opening: '' });
    }, [open, party]);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const save = useSave(() => (party
        ? put(`${path}/${party.id}`, { name: f.name, mobile: f.mobile, address: f.address })
        : post(path, { name: f.name, mobile: f.mobile, address: f.address, opening_balance: toPaise(f.opening) })), {
        success: 'Saved',
        onDone: (p) => { onOpenChange(false); onSaved?.(p); },
    });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>{party ? 'Edit' : 'New'} {type}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <Field label={type === 'retailer' ? 'Shop name' : 'Name'}><Input value={f.name} onChange={set('name')} className="h-11" autoFocus /></Field>
                    <Field label="Mobile"><Input value={f.mobile} onChange={set('mobile')} inputMode="tel" className="h-11" /></Field>
                    <Field label="Address"><Input value={f.address} onChange={set('address')} className="h-11" /></Field>
                    {!party && (
                        <Field label="Opening balance" hint={type === 'retailer' ? 'What this retailer already owes you.' : 'What you already owe this supplier.'}>
                            <AmountInput value={f.opening} onChange={(v) => setF({ ...f, opening: v })} />
                        </Field>
                    )}
                    <Button className="w-full h-11" disabled={!f.name.trim() || Number.isNaN(toPaise(f.opening)) || save.isPending} onClick={() => save.mutate()}>Save</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
