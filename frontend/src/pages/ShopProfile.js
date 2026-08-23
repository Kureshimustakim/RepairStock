import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { axiosInstance } from '../App';
import { getErrorMessage } from '../utils/errors';
import { Loader2 } from 'lucide-react';

const EMPTY_FORM = { shop_name: '', phone: '', email: '', address: '', upi_id: '', receipt_footer: '', business_hours: '' };

export default function ShopProfile() {
    const [form, setForm] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        axiosInstance.get('/shop/profile')
            .then((res) => setForm({
                shop_name: res.data.shop_name || '',
                phone: res.data.phone || '',
                email: res.data.email || '',
                address: res.data.address || '',
                upi_id: res.data.upi_id || '',
                receipt_footer: res.data.receipt_footer || '',
                business_hours: res.data.business_hours || '',
            }))
            .catch((err) => toast.error(getErrorMessage(err, 'Failed to load shop profile')))
            .finally(() => setLoading(false));
    }, []);

    const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

    const handleSave = async () => {
        setSaving(true);
        try {
            await axiosInstance.put('/shop/profile', form);
            toast.success('Shop profile updated');
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to save shop profile'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Shop Profile</h1>
                <p className="text-muted-foreground">Business details shown to your staff and, in future, on receipts and payments</p>
            </div>

            <Card className="p-5 space-y-4 max-w-md">
                {loading ? (
                    <div className="text-sm text-muted-foreground">Loading...</div>
                ) : (
                    <>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Shop Name</label>
                            <Input value={form.shop_name} onChange={setField('shop_name')} placeholder="Your shop's name" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Mobile Number</label>
                            <Input value={form.phone} onChange={setField('phone')} placeholder="9876543210" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Email</label>
                            <Input type="email" value={form.email} onChange={setField('email')} placeholder="yourshop@example.com" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Address</label>
                            <Input value={form.address} onChange={setField('address')} placeholder="Shop No, Street, City" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">UPI ID</label>
                            <Input value={form.upi_id} onChange={setField('upi_id')} placeholder="yourshop@upi" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Business Hours</label>
                            <Input value={form.business_hours} onChange={setField('business_hours')} placeholder="Mon–Sat, 10 AM – 8 PM" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-foreground">Receipt Footer</label>
                            <Textarea value={form.receipt_footer} onChange={setField('receipt_footer')} placeholder="Thank you for your business!" className="min-h-[70px]" />
                            <p className="text-xs text-muted-foreground">Shown at the bottom of Sale and Repair receipts.</p>
                        </div>
                        <Button onClick={handleSave} disabled={saving || !form.shop_name.trim()}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save
                        </Button>
                    </>
                )}
            </Card>
        </div>
    );
}
