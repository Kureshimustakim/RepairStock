import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, LogOut, Upload } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AmountInput, Card, Field, PageHeader } from '../../components/common';
import { axiosInstance, get, post, put } from '../../lib/api';
import { paiseToInput, toPaise, todayISO } from '../../lib/format';
import { useSave, useShop } from '../../lib/queries';
import { downloadCsv, downloadZip } from '../../lib/files';
import { getErrorMessage } from '../../utils/errors';

/** Shrink the logo to 256px so it fits in the database and on the slip. */
function resizeImage(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, 256 / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

function ShopProfileCard() {
    const { data: shop } = useShop();
    const [f, setF] = useState(null);
    useEffect(() => { if (shop && !f) setF(shop); }, [shop, f]);
    const save = useSave(() => put('/shop/profile', {
        shop_name: f.shop_name, owner_name: f.owner_name, phone: f.phone, email: f.email, address: f.address,
        upi_id: f.upi_id, receipt_footer: f.receipt_footer, logo: f.logo,
    }), { success: 'Shop profile saved' });
    if (!f) return null;
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const pickLogo = async (e) => {
        const file = e.target.files?.[0];
        if (file) setF({ ...f, logo: await resizeImage(file) });
    };
    return (
        <Card title="Shop profile">
            <p className="text-xs text-muted-foreground mb-3">Shown on the slip, the receipt and the WhatsApp messages.</p>
            <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Shop name"><Input value={f.shop_name || ''} onChange={set('shop_name')} className="h-11" /></Field>
                <Field label="Owner name"><Input value={f.owner_name || ''} onChange={set('owner_name')} className="h-11" /></Field>
                <Field label="Mobile"><Input value={f.phone || ''} onChange={set('phone')} inputMode="tel" className="h-11" /></Field>
                <Field label="UPI ID"><Input value={f.upi_id || ''} onChange={set('upi_id')} placeholder="name@okaxis" className="h-11" /></Field>
                <Field label="Email"><Input value={f.email || ''} onChange={set('email')} className="h-11" /></Field>
                <Field label="Address"><Input value={f.address || ''} onChange={set('address')} className="h-11" /></Field>
                <Field label="Line at the bottom of receipts" className="sm:col-span-2"><Input value={f.receipt_footer || ''} onChange={set('receipt_footer')} placeholder="Thank you!" className="h-11" /></Field>
            </div>
            <div className="flex items-center gap-3 mt-3">
                {f.logo ? <img src={f.logo} alt="Logo" className="w-14 h-14 rounded-lg object-contain border border-border" /> : <div className="w-14 h-14 rounded-lg border border-dashed border-border" />}
                <label className="text-sm font-semibold text-primary cursor-pointer">{f.logo ? 'Change logo' : 'Add logo (optional)'}<input type="file" accept="image/*" className="hidden" onChange={pickLogo} /></label>
                {f.logo && <button className="text-sm text-muted-foreground" onClick={() => setF({ ...f, logo: null })}>Remove</button>}
            </div>
            <Button className="w-full mt-4" disabled={!f.shop_name?.trim() || save.isPending} onClick={() => save.mutate()}>Save profile</Button>
        </Card>
    );
}

function ImportRow({ kind, label }) {
    const input = useRef(null);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState([]);
    const upload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setBusy(true);
        setErrors([]);
        try {
            const form = new FormData();
            form.append('file', file);
            const res = (await axiosInstance.post(`/data/import/${kind}`, form)).data;
            if (res.errors.length) {
                setErrors(res.errors);
                toast.error('Nothing was saved. Please fix the rows below.');
            } else {
                toast.success(`${res.saved} ${label.toLowerCase()} imported`);
            }
        } catch (err) {
            toast.error(getErrorMessage(err, 'Import failed'));
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="py-3 border-b border-border last:border-0">
            <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{label}</span>
                <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => downloadCsv(`/data/sample/${kind}`, `${kind}-sample.csv`)}><Download className="w-4 h-4 mr-1" /> Sample</Button>
                    <Button size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload className="w-4 h-4 mr-1" /> {busy ? 'Checking...' : 'Import'}</Button>
                    <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={upload} />
                </div>
            </div>
            {errors.length > 0 && (
                <ul className="mt-2 text-xs text-red-600 space-y-0.5 list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            )}
        </div>
    );
}

function OpeningCard() {
    const { data } = useQuery({ queryKey: ['/payments/opening'], queryFn: () => get('/payments/opening') });
    const [f, setF] = useState(null);
    useEffect(() => { if (data && !f) setF({ cash: paiseToInput(data.cash), gpay: paiseToInput(data.gpay) }); }, [data, f]);
    const save = useSave(() => put('/payments/opening', { cash: toPaise(f.cash), gpay: toPaise(f.gpay) }), { success: 'Opening balances saved' });
    if (!f) return null;
    return (
        <Card title="Opening setup">
            <p className="text-xs text-muted-foreground mb-3">Money in hand on the day you start using the app. Supplier balances go in when you add each supplier (Suppliers → Add → Opening balance), or by importing the suppliers file above.</p>
            <div className="grid grid-cols-2 gap-3">
                <Field label="Opening Cash"><AmountInput value={f.cash} onChange={(v) => setF({ ...f, cash: v })} /></Field>
                <Field label="Opening GPay"><AmountInput value={f.gpay} onChange={(v) => setF({ ...f, gpay: v })} /></Field>
            </div>
            <Button className="w-full mt-4" variant="outline" disabled={Number.isNaN(toPaise(f.cash)) || Number.isNaN(toPaise(f.gpay)) || save.isPending} onClick={() => save.mutate()}>Save opening balances</Button>
            <Link to="/suppliers" className="block text-center text-sm text-primary font-semibold mt-3">Open suppliers</Link>
        </Card>
    );
}

function PasswordCard() {
    const [f, setF] = useState({ current_password: '', new_password: '' });
    const save = useSave(() => post('/auth/change-password', f), { success: 'Password changed', onDone: () => setF({ current_password: '', new_password: '' }) });
    return (
        <Card title="Change password">
            <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Current password"><Input type="password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} className="h-11" autoComplete="current-password" /></Field>
                <Field label="New password" hint="At least 8 characters with upper and lower case, a number and a symbol."><Input type="password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} className="h-11" autoComplete="new-password" /></Field>
            </div>
            <Button className="w-full mt-3" variant="outline" disabled={!f.current_password || !f.new_password || save.isPending} onClick={() => save.mutate()}>Change password</Button>
        </Card>
    );
}

export default function Settings({ onLogout }) {
    return (
        <div className="max-w-3xl space-y-4">
            <PageHeader title="Settings" />
            <ShopProfileCard />
            <Card title="Import from CSV">
                <p className="text-xs text-muted-foreground mb-1">Download the sample, fill it in Excel or Google Sheets, save as CSV and import. Every row is checked first; if any row is wrong, nothing is saved.</p>
                <ImportRow kind="retailers" label="Retailers" />
                <ImportRow kind="suppliers" label="Suppliers" />
                <ImportRow kind="stock" label="Stock" />
            </Card>
            <OpeningCard />
            <Card title="Export my data">
                <p className="text-xs text-muted-foreground mb-3">Downloads ledgers, stock, expenses, the Cash and GPay flow and more as CSV files (open in Excel).</p>
                <Button className="w-full" variant="outline" onClick={() => downloadZip('/data/export', `repairstock-data-${todayISO()}.zip`)}><Download className="w-4 h-4 mr-1" /> Export my data</Button>
            </Card>
            <PasswordCard />
            <Button variant="outline" className="w-full text-destructive" onClick={onLogout}><LogOut className="w-4 h-4 mr-1" /> Logout</Button>
        </div>
    );
}
