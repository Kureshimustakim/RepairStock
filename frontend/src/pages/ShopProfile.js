import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { axiosInstance } from '../App';
import { getErrorMessage } from '../utils/errors';
import { Loader2 } from 'lucide-react';

export default function ShopProfile() {
    const [shopName, setShopName] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        axiosInstance.get('/shop/profile')
            .then((res) => setShopName(res.data.shop_name))
            .catch((err) => toast.error(getErrorMessage(err, 'Failed to load shop profile')))
            .finally(() => setLoading(false));
    }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            await axiosInstance.put('/shop/profile', { shop_name: shopName });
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
                <div>
                    <h2 className="text-sm font-semibold text-foreground">Shop Name</h2>
                    <p className="text-sm text-muted-foreground">Shown in the staff header instead of an individual account name.</p>
                </div>
                {loading ? (
                    <div className="text-sm text-muted-foreground">Loading...</div>
                ) : (
                    <>
                        <Input
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="Your shop's name"
                        />
                        <Button onClick={handleSave} disabled={saving || !shopName.trim()}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save
                        </Button>
                    </>
                )}
            </Card>
        </div>
    );
}
