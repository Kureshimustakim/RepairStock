import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { AmountInput, Card, Field, PageHeader, SaveBar } from '@/shared/components';
import { PartyPicker } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { post } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { toPaise } from '@/shared/lib/format';

export default function NewRepair() {
    const navigate = useNavigate();
    const [type, setType] = useState('direct');
    const [retailer, setRetailer] = useState(null);
    const [picker, setPicker] = useState(false);
    const [f, setF] = useState({ customer_name: '', customer_phone: '', phone_model: '', problem: '', password: '', estimate: '' });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const save = useSave(() => post('/repairs', { ...f, estimate: toPaise(f.estimate) || 0, customer_type: type, retailer_id: retailer?.id }), {
        success: (r) => `Token #${r.token} created`,
        onDone: (r) => navigate(`/repairs/${r.id}?new=1`, { replace: true }),
    });
    const ready = f.phone_model.trim() && f.problem.trim() && (type === 'retailer' ? retailer : f.customer_name.trim()) && !Number.isNaN(toPaise(f.estimate));

    return (
        <div className="max-w-xl lg:max-w-none">
            <PageHeader title="New repair" back />
            <Card className="lg:p-6">
                <form className="space-y-3 lg:space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(); }}>
                    {/* Computer: customer on the left, phone on the right */}
                    <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-8">
                    <div className="space-y-3 lg:space-y-4">
                    <p className="hidden lg:block text-xs font-semibold tracking-[0.12em] text-muted-foreground">CUSTOMER</p>
                    <div className="grid grid-cols-2 gap-2">
                        {[['direct', 'Direct customer'], ['retailer', 'Retailer']].map(([key, label]) => (
                            <button key={key} type="button" onClick={() => setType(key)}
                                className={cn('h-10 rounded-xl border text-sm font-medium', type === key ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted')}>
                                {label}
                            </button>
                        ))}
                    </div>
                    {type === 'retailer' && (
                        <Field label="Retailer">
                            <button type="button" onClick={() => setPicker(true)} className="w-full h-10 px-3 text-left rounded-xl border border-input bg-white">
                                {retailer ? retailer.name : <span className="text-muted-foreground">Choose retailer</span>}
                            </button>
                        </Field>
                    )}
                    <div className="grid sm:grid-cols-2 gap-4">
                        <Field label={type === 'retailer' ? 'Customer name (optional)' : 'Customer name'}>
                            <Input value={f.customer_name} onChange={set('customer_name')} className="h-10" />
                        </Field>
                        <Field label="Phone number" hint="For the WhatsApp token">
                            <Input value={f.customer_phone} onChange={set('customer_phone')} inputMode="tel" className="h-10" />
                        </Field>
                    </div>
                    </div>
                    <div className="space-y-3 lg:space-y-4 lg:border-l lg:border-border lg:pl-8">
                    <p className="hidden lg:block text-xs font-semibold tracking-[0.12em] text-muted-foreground">PHONE</p>
                    <Field label="Phone model"><Input value={f.phone_model} onChange={set('phone_model')} placeholder="e.g. Vivo Y200" className="h-10" /></Field>
                    <Field label="Problem"><Textarea value={f.problem} onChange={set('problem')} rows={2} placeholder="e.g. Display broken" /></Field>
                    <Field label="Estimated amount (optional)" hint="What you told the customer. Printed on the slip. Final amount is decided at delivery.">
                        <AmountInput value={f.estimate} onChange={(v) => setF((x) => ({ ...x, estimate: v }))} />
                    </Field>
                    <Field label="Phone password (optional)" hint="Kept hidden. Never printed or sent.">
                        <Input value={f.password} onChange={set('password')} autoComplete="off" className="h-10" />
                    </Field>
                    </div>
                    </div>
                    <SaveBar onPage={false} className="lg:flex lg:justify-end"><Button loading={save.isPending} type="submit" className="w-full h-11 text-[15px] lg:w-auto lg:min-w-64 lg:px-8" disabled={!ready || save.isPending}>Save and make token</Button></SaveBar>
                </form>
            </Card>
            <PartyPicker open={picker} onOpenChange={setPicker} type="retailer"
                onPick={(r) => { setRetailer(r); if (!f.customer_phone) setF((x) => ({ ...x, customer_phone: r.mobile || '' })); }} />
        </div>
    );
}
