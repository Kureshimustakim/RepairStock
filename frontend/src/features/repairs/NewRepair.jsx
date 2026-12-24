import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { AmountInput, ChooseButton, Card, Field, PageHeader, SaveBar } from '@/shared/components';
import { PartyPicker } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { useCreateRepair } from '@/features/repairs/api';
import { toPaise } from '@/shared/lib/format';

export default function NewRepair() {
    const navigate = useNavigate();
    // Opened from a retailer's page: that retailer is already chosen.
    const fromRetailer = useLocation().state?.retailer;
    const [type, setType] = useState(fromRetailer ? 'retailer' : 'direct');
    const [retailer, setRetailer] = useState(fromRetailer || null);
    const [picker, setPicker] = useState(false);
    const [f, setF] = useState({ customer_name: '', customer_phone: fromRetailer?.mobile || '', phone_model: '', problem: '', password: '', estimate: '' });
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
        <div className="max-w-xl lg:max-w-none">
            <PageHeader title="New repair" back />
            <Card className="lg:p-6">
                <form className="space-y-3 lg:space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(body()); }}>
                    {/* Computer: customer on the left, phone on the right */}
                    <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-8">
                    <div className="space-y-3 lg:space-y-4">
                    <p className="hidden lg:block text-base font-semibold">Customer</p>
                    <div className="grid grid-cols-2 gap-2">
                        {[['direct', 'Direct customer'], ['retailer', 'Retailer']].map(([key, label]) => (
                            <button key={key} type="button" onClick={() => setType(key)}
                                className={cn('h-10 rounded-xl border text-sm font-medium transition-colors', type === key ? 'bg-secondary text-foreground border-transparent' : 'bg-card border-input hover:bg-muted')}>
                                {label}
                            </button>
                        ))}
                    </div>
                    {type === 'retailer' && (
                        <Field label="Retailer">
                            <ChooseButton value={retailer?.name} placeholder="Choose retailer" onClick={() => setPicker(true)} />
                        </Field>
                    )}
                    <div className="grid sm:grid-cols-2 gap-4">
                        <Field label={type === 'retailer' ? 'Customer name (optional)' : 'Customer name'}>
                            <Input value={f.customer_name} onChange={set('customer_name')} />
                        </Field>
                        <Field label="Phone number" hint="For the WhatsApp token">
                            <Input value={f.customer_phone} onChange={set('customer_phone')} inputMode="tel" />
                        </Field>
                    </div>
                    </div>
                    <div className="space-y-3 lg:space-y-4 lg:border-l lg:border-border lg:pl-8">
                    <p className="hidden lg:block text-base font-semibold">Phone</p>
                    <Field label="Phone model"><Input value={f.phone_model} onChange={set('phone_model')} placeholder="e.g. Vivo Y200" /></Field>
                    <Field label="Problem"><Textarea value={f.problem} onChange={set('problem')} rows={2} placeholder="e.g. Display broken" /></Field>
                    <Field label="Estimated amount (optional)" hint="What you told the customer. Printed on the slip. Final amount is decided at delivery.">
                        <AmountInput value={f.estimate} onChange={(v) => setF((x) => ({ ...x, estimate: v }))} />
                    </Field>
                    <Field label="Phone password (optional)" hint="Kept hidden. Never printed or sent.">
                        <Input value={f.password} onChange={set('password')} autoComplete="off" />
                    </Field>
                    </div>
                    </div>
                    <SaveBar onPage={false} className="lg:flex lg:flex-col lg:items-end">
                        <Button loading={save.isPending} type="submit" className="w-full h-11 text-[15px] lg:w-auto lg:min-w-64 lg:px-8" disabled={!ready || save.isPending}>Save and make token</Button>
                        {/* A turned-off Save says what is still missing, top to bottom of the form */}
                        {!ready && !save.isPending && <p className="text-[13px] text-muted-foreground text-center mt-2">{missingText} to save.</p>}
                    </SaveBar>
                </form>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type="retailer"
                onPick={(r) => { setRetailer(r); if (!f.customer_phone) setF((x) => ({ ...x, customer_phone: r.mobile || '' })); }} />
        </div>
    );
}
