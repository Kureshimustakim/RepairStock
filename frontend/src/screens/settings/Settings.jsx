import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronDown, Download, KeyRound, LogOut, MessageCircle, Pencil, Plus, Tags, Trash2, Upload, Wallet } from 'lucide-react';
import { Checkbox } from '../../components/ui/checkbox';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { AmountInput, Field, PageHeader } from '../../components/common';
import { cn } from '../../lib/utils';
import { getWhatsAppPref, setWhatsAppPref } from '../../lib/whatsapp';
import { axiosInstance, del, get, post, put } from '../../lib/api';
import { paiseToInput, toPaise } from '../../lib/format';
import { backupText, useBackup, useBackupStatus, useSave, useShop } from '../../lib/queries';
import { downloadCsv } from '../../lib/files';
import { getErrorMessage } from '../../utils/errors';
import { askConfirm } from '../../lib/confirm';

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

const PROFILE_FIELDS = [
    ['owner_name', 'Owner name'],
    ['phone', 'Mobile number', 'tel'],
    ['upi_id', 'UPI ID', '', 'name@okaxis'],
    ['email', 'Email ID', 'email'],
    ['address', 'Address'],
    ['receipt_footer', 'Line at the bottom of receipts', '', 'Thank you, visit again'],
];

function initials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || 'RS').slice(0, 2)).toUpperCase();
}

function Logo({ src, name, size = 'w-16 h-16 text-xl' }) {
    return src
        ? <img src={src} alt="Logo" className={cn(size, 'rounded-full object-cover border border-border bg-white flex-shrink-0')} />
        : <div className={cn(size, 'rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center flex-shrink-0')}>{initials(name)}</div>;
}

/** Shop profile like a phone's account card: tap to see details, pen to edit. */
function ShopProfileCard() {
    const { data: shop } = useShop();
    const [open, setOpen] = useState(false);
    const [f, setF] = useState(null); // the edit form; null = read-only
    const logoInput = useRef(null);
    const save = useSave(() => put('/shop/profile', {
        shop_name: f.shop_name, owner_name: f.owner_name, phone: f.phone, email: f.email, address: f.address,
        upi_id: f.upi_id, receipt_footer: f.receipt_footer, logo: f.logo,
    }), { success: 'Shop profile saved', onDone: () => setF(null) });
    if (!shop) return null;

    const missing = [!shop.phone && 'mobile number', !shop.upi_id && 'UPI ID'].filter(Boolean);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const pickLogo = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) setF({ ...f, logo: await resizeImage(file) });
    };
    const startEdit = (e) => { e.stopPropagation(); setOpen(true); setF({ ...shop }); };

    return (
        <div className="rounded-3xl bg-card border border-border shadow-sm overflow-hidden">
            <button type="button" onClick={() => { if (!f) setOpen(!open); }} className="w-full flex items-center justify-between gap-4 p-5 text-left">
                <div className="min-w-0">
                    <p className="text-xl font-bold truncate">{shop.shop_name || 'Your shop'}</p>
                    <p className="text-sm text-muted-foreground truncate">Shop profile{shop.owner_name ? ` · ${shop.owner_name}` : ''}</p>
                    {missing.length > 0 && <p className="text-xs text-amber-700 mt-1">Add {missing.join(' and ')}</p>}
                </div>
                <Logo src={shop.logo} name={shop.shop_name} />
            </button>

            {open && !f && (
                <div className="px-5 pb-5 border-t border-border">
                    <div className="flex justify-between items-center pt-3 pb-1">
                        <p className="text-xs text-muted-foreground">Shown on the slip, the receipt and WhatsApp messages.</p>
                        <button type="button" aria-label="Edit shop profile" onClick={startEdit} className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-primary">
                            <Pencil size={18} />
                        </button>
                    </div>
                    {PROFILE_FIELDS.map(([key, label]) => (
                        <div key={key} className="py-2 border-b border-border last:border-0 grid grid-cols-[9rem_1fr] gap-2 text-sm">
                            <span className="text-muted-foreground">{label}</span>
                            <span className={shop[key] ? 'font-medium break-words' : 'text-muted-foreground italic'}>{shop[key] || 'Not set'}</span>
                        </div>
                    ))}
                </div>
            )}

            {f && (
                <div className="px-5 pb-5 border-t border-border space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={() => logoInput.current?.click()} className="relative" aria-label="Change logo">
                            <Logo src={f.logo} name={f.shop_name} />
                            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center border-2 border-card"><Pencil size={12} /></span>
                        </button>
                        <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={pickLogo} />
                        <div className="text-sm">
                            <button type="button" className="font-semibold text-primary block" onClick={() => logoInput.current?.click()}>{f.logo ? 'Change logo' : 'Add logo'}</button>
                            {f.logo && <button type="button" className="text-muted-foreground" onClick={() => setF({ ...f, logo: null })}>Remove logo</button>}
                        </div>
                    </div>
                    <Field label="Shop name"><Input value={f.shop_name || ''} onChange={set('shop_name')} className="h-11" /></Field>
                    {PROFILE_FIELDS.map(([key, label, inputMode, placeholder]) => (
                        <Field key={key} label={label}>
                            <Input value={f[key] || ''} onChange={set(key)} inputMode={inputMode || undefined} placeholder={placeholder} className="h-11" />
                        </Field>
                    ))}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button variant="outline" onClick={() => setF(null)}>Cancel</Button>
                        <Button disabled={!f.shop_name?.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
                    </div>
                </div>
            )}
        </div>
    );
}

/** A settings row with an icon; tap to open its content below. */
function Section({ icon: Icon, title, subtitle, children }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border-b border-border last:border-0">
            <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/50">
                <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0"><Icon size={18} /></span>
                <span className="flex-1 min-w-0">
                    <span className="block font-semibold">{title}</span>
                    {subtitle && <span className="block text-xs text-muted-foreground truncate">{subtitle}</span>}
                </span>
                <ChevronDown size={18} className={cn('text-muted-foreground transition-transform', open && 'rotate-180')} />
            </button>
            {open && <div className="px-4 pb-4">{children}</div>}
        </div>
    );
}

/** Categories: add, rename, delete (only if unused), with Mark / Quality ticks. */
function CategoriesSetting() {
    const { data: cats = [] } = useQuery({ queryKey: ['/catalog/categories'], queryFn: () => get('/catalog/categories') });
    const [form, setForm] = useState(null); // { key?, label, has_mark, has_quality }
    const save = useSave(() => (form.key
        ? put(`/catalog/categories/${form.key}`, { label: form.label, has_mark: form.has_mark, has_quality: form.has_quality })
        : post('/catalog/categories', { label: form.label, has_mark: form.has_mark, has_quality: form.has_quality })),
    { success: 'Category saved', onDone: () => setForm(null) });
    const remove = useSave((key) => del(`/catalog/categories/${key}`), { success: 'Category deleted' });
    const tick = (field, label, locked) => (
        <label className={cn('flex items-center gap-2 text-sm', locked && 'opacity-60')}>
            <Checkbox checked={!!form[field]} disabled={locked} onCheckedChange={(v) => setForm({ ...form, [field]: !!v })} /> {label}
        </label>
    );
    return (
        <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Part groups in Stock and Prices. Mark = brand of the part (Mercury, Ticon...). Quality = AAA, OLED...</p>
            {cats.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-2 py-2 border-b border-border last:border-0">
                    <div className="min-w-0">
                        <p className="font-semibold">{c.label}</p>
                        <p className="text-xs text-muted-foreground">{[c.has_mark && 'Mark', c.has_quality && 'Quality'].filter(Boolean).join(' + ') || 'No mark or quality'}</p>
                    </div>
                    <div className="flex gap-1">
                        <button type="button" aria-label={`Edit ${c.label}`} onClick={() => setForm({ ...c })} className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-primary"><Pencil size={16} /></button>
                        <button type="button" aria-label={`Delete ${c.label}`} disabled={c.in_use || remove.isPending}
                            title={c.in_use ? 'Used by stock or prices' : 'Delete'}
                            onClick={async () => (await askConfirm({ title: `Delete ${c.label}?`, message: 'This category is not used by any part.', confirmText: 'Delete' })) && remove.mutate(c.key)}
                            className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground disabled:opacity-30"><Trash2 size={16} /></button>
                    </div>
                </div>
            ))}
            {form ? (
                <div className="rounded-xl border border-border p-3 space-y-3">
                    <Field label={form.key ? 'Rename category' : 'New category'}>
                        <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Speaker" className="h-11" autoFocus />
                    </Field>
                    <div className="flex gap-4">{tick('has_mark', 'Has Mark', form.in_use)}{tick('has_quality', 'Has Quality', form.in_use)}</div>
                    {form.in_use && <p className="text-xs text-muted-foreground">Mark / Quality can't change while stock or prices use this category.</p>}
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                        <Button disabled={!form.label?.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
                    </div>
                </div>
            ) : (
                <Button variant="outline" className="w-full" onClick={() => setForm({ label: '', has_mark: false, has_quality: false })}><Plus className="w-4 h-4 mr-1" /> Add category</Button>
            )}
        </div>
    );
}

function WhatsAppSetting() {
    const [pref, setPref] = useState(getWhatsAppPref());
    const options = [['whatsapp', 'WhatsApp'], ['business', 'WhatsApp Business'], ['', 'Ask every time']];
    return (
        <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Which app opens for tokens, receipts and account messages on this device.</p>
            {options.map(([value, label]) => (
                <button key={label} type="button" onClick={() => { setWhatsAppPref(value); setPref(value); toast.success(`WhatsApp: ${label}`); }}
                    className={cn('w-full h-11 px-3 rounded-xl border text-sm font-semibold text-left', pref === value ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}>
                    {label}
                </button>
            ))}
        </div>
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
                <ul className="mt-2 text-xs text-red-700 space-y-0.5 list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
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
        <div>
            <p className="text-xs text-muted-foreground mb-3">Money in hand on the day you start using the app. Supplier balances go in when you add each supplier (Suppliers → Add → Opening balance), or by importing the suppliers file above.</p>
            {data.locked && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 mb-3">You already have entries, so a change here is saved as a correction for the difference. The first opening entry stays in the history.</p>}
            <div className="grid grid-cols-2 gap-3">
                <Field label="Opening Cash"><AmountInput value={f.cash} onChange={(v) => setF({ ...f, cash: v })} /></Field>
                <Field label="Opening GPay"><AmountInput value={f.gpay} onChange={(v) => setF({ ...f, gpay: v })} /></Field>
            </div>
            <Button className="w-full mt-4" variant="outline" disabled={Number.isNaN(toPaise(f.cash)) || Number.isNaN(toPaise(f.gpay)) || save.isPending} onClick={() => save.mutate()}>Save opening balances</Button>
            <Link to="/suppliers" className="block text-center text-sm text-primary font-semibold mt-3">Open suppliers</Link>
        </div>
    );
}

function PasswordCard() {
    const [f, setF] = useState({ current_password: '', new_password: '' });
    const save = useSave(() => post('/auth/change-password', f), { success: 'Password changed', onDone: () => setF({ current_password: '', new_password: '' }) });
    return (
        <div>
            <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Current password"><Input type="password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} className="h-11" autoComplete="current-password" /></Field>
                <Field label="New password" hint="At least 8 characters with upper and lower case, a number and a symbol."><Input type="password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} className="h-11" autoComplete="new-password" /></Field>
            </div>
            <Button className="w-full mt-3" variant="outline" disabled={!f.current_password || !f.new_password || save.isPending} onClick={() => save.mutate()}>Change password</Button>
        </div>
    );
}

export default function Settings({ onLogout }) {
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    return (
        <div className="max-w-3xl space-y-4">
            <PageHeader title="Settings" />
            <ShopProfileCard />
            <div className="rounded-3xl bg-card border border-border shadow-sm overflow-hidden">
                <Section icon={MessageCircle} title="WhatsApp" subtitle="Normal WhatsApp or WhatsApp Business">
                    <WhatsAppSetting />
                </Section>
                <Section icon={Tags} title="Categories" subtitle="Display, Battery, Middle...">
                    <CategoriesSetting />
                </Section>
                <Section icon={Upload} title="Import from CSV" subtitle="Retailers, suppliers and stock">
                    <p className="text-xs text-muted-foreground mb-1">Download the sample, fill it in Excel or Google Sheets, save as CSV and import. Every row is checked first; if any row is wrong, nothing is saved.</p>
                    <ImportRow kind="retailers" label="Retailers" />
                    <ImportRow kind="suppliers" label="Suppliers" />
                    <ImportRow kind="stock" label="Stock" />
                </Section>
                <Section icon={Wallet} title="Opening setup" subtitle="Cash and GPay in hand when you started">
                    <OpeningCard />
                </Section>
                <Section icon={Download} title="Export my data (backup)" subtitle={backupText(backup) || 'All records as CSV files and a full backup'}>
                    <p className="text-xs text-muted-foreground mb-3">
                        One zip file: ledgers, stock, expenses, the Cash and GPay flow and more as CSV files (open in Excel), plus a full
                        backup to restore everything if the data is ever lost. Keep it safe, e.g. in Google Drive or WhatsApp it to yourself.
                        Do this at least once a week.
                    </p>
                    <Button className="w-full" variant="outline" onClick={makeBackup}><Download className="w-4 h-4 mr-1" /> Export my data</Button>
                </Section>
                <Section icon={KeyRound} title="Change password">
                    <PasswordCard />
                </Section>
                <button type="button" onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/50 text-destructive">
                    <span className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0"><LogOut size={18} /></span>
                    <span className="font-semibold">Logout</span>
                </button>
            </div>
        </div>
    );
}
