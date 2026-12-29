import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { AmountInput, ChooseButton, Card, Field, Fold, Hint, PageHeader, SaveBar, Segmented } from '@/shared/components';
import { PartyPicker } from '@/shared/components/pickers';
import { useCreateRepair } from '@/features/repairs/api';
import { partyName, toPaise } from '@/shared/lib/format';

export default function NewRepair() {
    const navigate = useNavigate();
    const [type, setType] = useState('direct');
    const [retailer, setRetailer] = useState(null);
    const [picker, setPicker] = useState(false);
    const [f, setF] = useState({ customer_name: '', customer_phone: '', phone_model: '', problem: '', password: '', estimate: '' });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const save = useCreateRepair((r) => navigate(`/repairs/${r.id}?new=1`, { replace: true }));
    const body = () => ({ ...f, estimate: toPaise(f.estimate) || 0, customer_type: type, retailer_id: retailer?.id });
    const ready = f.phone_model.trim() && f.problem.trim() && (type === 'retailer' ? retailer : f.customer_name.trim()) && !Number.isNaN(toPaise(f.estimate));
    const missingText = type === 'retailer' && !retailer ? 'Choose the retailer'
        : type !== 'retailer' && !f.customer_name.trim() ? 'Enter the customer name'
        : !f.phone_model.trim() ? 'Enter the phone model'
        : !f.problem.trim() ? 'Enter the problem'
        : 'Fix the estimated amount';

    return (
        <div className="max-w-xl mx-auto lg:max-w-none">
            <PageHeader title="New repair" back />
            <Card className="lg:p-6">
                <form className="space-y-3 lg:space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(body()); }}>
                    {/* Computer: customer on the left, phone on the right */}
                    <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-8">
                    <div className="space-y-3 lg:space-y-4">
                    <div>
                        <p className="hidden lg:block text-base font-semibold mb-4">Customer</p>
                        <Segmented label="Who brought the phone" value={type} onChange={setType} options={[['direct', 'Direct customer'], ['retailer', 'Retailer']]} />
                    </div>
                    <Fold open={type === 'retailer'}>
                        <Field label="Retailer">
                            <ChooseButton value={partyName(retailer)} placeholder="Choose retailer" onClick={() => setPicker(true)} />
                        </Field>
                    </Fold>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <Field label={type === 'retailer' ? 'Customer name (optional)' : 'Customer name'}>
                            <Input value={f.customer_name} onChange={set('customer_name')} autoComplete="off" autoCapitalize="words" />
                        </Field>
                        <Field label="Phone number" hint="For the WhatsApp token">
                            <Input value={f.customer_phone} onChange={set('customer_phone')} inputMode="tel" autoComplete="off" />
                        </Field>
                    </div>
                    </div>
                    <div className="space-y-3 lg:space-y-4 lg:border-l lg:border-border lg:pl-8">
                    <div>
                        <p className="hidden lg:block text-base font-semibold mb-4">Phone</p>
                        <Field label="Phone model"><Input value={f.phone_model} onChange={set('phone_model')} placeholder="e.g. Vivo Y200" autoComplete="off" autoCapitalize="words" /></Field>
                    </div>
                    <Field label="Problem"><Textarea value={f.problem} onChange={set('problem')} rows={2} placeholder="e.g. Display broken" /></Field>
                    <Field label="Estimated amount (optional)" hint="Printed on the slip.">
                        <AmountInput value={f.estimate} onChange={(v) => setF((x) => ({ ...x, estimate: v }))} />
                    </Field>
                    <Field label="Phone password (optional)" hint="Never printed or sent.">
                        <Input value={f.password} onChange={set('password')} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                    </Field>
                    </div>
                    </div>
                    <SaveBar className="lg:flex lg:flex-col lg:items-end">
                        {/* A turned-off Save says what is still missing, top to bottom of the form */}
                        <Hint>{!ready && !save.isPending && `${missingText} to save.`}</Hint>
                        <Button loading={save.isPending} type="submit" className="w-full h-11 text-[15px] lg:w-auto lg:min-w-64 lg:px-8" disabled={!ready || save.isPending}>Save and make token</Button>
                    </SaveBar>
                </form>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type="retailer"
                onPick={(r) => { setRetailer(r); if (!f.customer_phone) setF((x) => ({ ...x, customer_phone: r.mobile || '' })); }} />
        </div>
    );
}
