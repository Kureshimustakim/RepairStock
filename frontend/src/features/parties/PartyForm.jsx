import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AmountInput, Field, Fold, Hint } from '@/shared/components';
import { paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';
import { useFixOpening, useSaveParty, useToggleActive } from '@/features/parties/api';

/** Add (with opening balance) or edit a retailer or supplier.
 * details: open as "Retailer details", fields read-only; a tap on any field
 * makes all of them editable at once, with one Save. */
export default function PartyForm({ open, onOpenChange, type, party, onSaved, details: asDetails = false }) {
    const [f, setF] = useState({ name: '', owner: '', mobile: '', address: '', opening: '' });
    const [fix, setFix] = useState('');
    const [editing, setEditing] = useState(!asDetails);
    useEffect(() => {
        if (open) {
            setEditing(!(asDetails && party));
            setF({ name: party?.name || '', owner: party?.owner_name || '', mobile: party?.mobile || '', address: party?.address || '', opening: '' });
            setFix(party ? paiseToInput(party.opening_balance || 0) : '');
        }
    }, [open, party, asDetails]);
    const save = useSaveParty(type, party, (p) => { onOpenChange(false); onSaved?.(p); });
    // The opening balance is only given when adding; later it is corrected below.
    // Owner name: retailers only (optional).
    const isRetailer = type === 'retailer';
    const details = { name: f.name, ...(isRetailer && { owner_name: f.owner }), mobile: f.mobile, address: f.address };
    const body = () => (party ? details : { ...details, opening_balance: toPaise(f.opening) });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    // Details mode: fields are read-only until one is tapped. Switch when the tap is
    // finished (the sheet grows, so an earlier switch would put Save under the finger),
    // then focus the box again so the phone keyboard opens.
    const startEdit = (e) => {
        if (editing) return;
        const el = e.currentTarget;
        flushSync(() => setEditing(true));
        el.blur();
        el.focus();
    };
    const box = (k, extra = {}) => ({
        value: f[k], onChange: set(k), readOnly: !editing, onClick: startEdit,
        onKeyDown: (e) => { if (!editing && e.key === 'Enter') startEdit(e); },
        className: cn(!editing && 'bg-muted border-transparent cursor-pointer'), ...extra,
    });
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
                <DialogHeader><DialogTitle>{!party ? `New ${type}` : editing ? `Edit ${type}` : `${isRetailer ? 'Retailer' : 'Supplier'} details`}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <Fold open={!editing}><p className="-mt-1 text-[13px] text-muted-foreground">Tap any field to change it.</p></Fold>
                    {/* Retailer: shop and owner side by side; supplier: just the name */}
                    {isRetailer ? (
                        <div className="grid grid-cols-2 gap-2.5">
                            <Field label="Shop name"><Input {...box('name', { autoFocus: !asDetails })} /></Field>
                            <Field label="Owner (optional)"><Input {...box('owner', { placeholder: editing ? '' : 'Not added' })} /></Field>
                        </div>
                    ) : <Field label="Name"><Input {...box('name', { autoFocus: !asDetails })} /></Field>}
                    <div className="grid grid-cols-2 gap-2.5">
                        <Field label="Mobile"><Input {...box('mobile', { inputMode: 'tel', placeholder: editing ? '' : 'Not added' })} /></Field>
                        <Field label="Address"><Input {...box('address', { placeholder: editing ? '' : 'Not added' })} /></Field>
                    </div>
                    {!party && (
                        <Field label="Opening balance" hint={isRetailer ? 'What they already owe you.' : 'What you already owe them.'}>
                            <AmountInput value={f.opening} onChange={(v) => setF({ ...f, opening: v })} />
                        </Field>
                    )}
                    <Fold open={editing}>
                        <Hint>{!party && !f.name.trim() && `Enter the ${isRetailer ? 'shop name' : 'name'} to save.`}</Hint>
                        <Button loading={save.isPending} className="w-full h-10" disabled={!f.name.trim() || Number.isNaN(toPaise(f.opening)) || save.isPending} onClick={() => save.mutate(body())}>Save</Button>
                    </Fold>
                    {party && (
                        <div className={cn('space-y-3', editing && 'border-t border-border pt-3 mt-1')}>
                            <Field label="Opening balance" hint="Wrong? Correct it. The old entry stays in the ledger.">
                                <div className="flex gap-2">
                                    <AmountInput value={fix} onChange={setFix} />
                                    <Button loading={fixOpening.isPending} variant="outline" className="h-10" onClick={askFix}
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
