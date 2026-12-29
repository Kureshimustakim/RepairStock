import { useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Field, Fold, Line, Loading } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { useShop } from '@/shared/api/queries';
import { useSaveShopProfile } from '@/features/settings/api';

/** Shrink the logo to 256px so it fits in the database and on the slip. */
export function resizeImage(file) {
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

export const PROFILE_FIELDS = [
    ['owner_name', 'Owner name'],
    ['phone', 'Mobile number', 'tel'],
    ['upi_id', 'UPI ID', '', 'name@okaxis'],
    ['email', 'Email ID', 'email'],
    ['address', 'Address'],
    ['receipt_footer', 'Line at the bottom of receipts', '', 'Thank you, visit again'],
];

export function initials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || 'RS').slice(0, 2)).toUpperCase();
}

export function Logo({ src, name, size = 'w-16 h-16 text-xl' }) {
    return src
        ? <img src={src} alt="Logo" className={cn(size, 'rounded-full object-cover border border-border bg-white flex-shrink-0')} />
        : <div className={cn(size, 'rounded-full bg-hero text-brand font-semibold flex items-center justify-center flex-shrink-0')}>{initials(name)}</div>;
}

/** Shop profile like a phone's account card: tap to see details, pen to edit. */
export function ShopProfileCard() {
    const { data: shop, isLoading } = useShop();
    const [open, setOpen] = useState(false);
    const [f, setF] = useState(null); // the edit form; null = read-only
    const logoInput = useRef(null);
    const save = useSaveShopProfile(() => setF(null));
    const body = () => ({
        shop_name: f.shop_name, owner_name: f.owner_name, phone: f.phone, email: f.email, address: f.address,
        upi_id: f.upi_id, receipt_footer: f.receipt_footer, logo: f.logo,
    });
    if (!shop) {
        return isLoading && (
            <Loading>
                <div className="h-20 lg:h-[88px] rounded-2xl bg-card border border-border p-4 flex items-center justify-between">
                    <span className="flex-1"><Line className="h-4 w-1/2" /><Line className="w-1/3 mt-2.5" /></span>
                    <span className="skeleton w-12 h-12 lg:w-14 lg:h-14 rounded-full" />
                </div>
            </Loading>
        );
    }

    const missing = [!shop.phone && 'mobile number', !shop.upi_id && 'UPI ID'].filter(Boolean);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const pickLogo = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) setF({ ...f, logo: await resizeImage(file) });
    };
    const startEdit = (e) => { e.stopPropagation(); setOpen(true); setF({ ...shop }); };

    return (
        <div className="item-in rounded-2xl bg-card border border-border overflow-hidden">
            <button type="button" onClick={() => { if (!f) setOpen(!open); }} aria-expanded={open} className={cn('w-full flex items-center justify-between gap-4 p-4 text-left transition-colors', !f && 'hover:bg-muted active:bg-muted')}>
                <div className="min-w-0">
                    <p className="text-lg font-semibold tracking-[-0.01em] truncate">{shop.shop_name || 'Your shop'}</p>
                    <p className="text-sm text-muted-foreground truncate">Shop profile{shop.owner_name ? ` · ${shop.owner_name}` : ''}</p>
                    {missing.length > 0 && <p className="text-xs text-warning mt-1">Add {missing.join(' and ')}</p>}
                </div>
                <Logo src={shop.logo} name={shop.shop_name} size="w-12 h-12 text-base lg:w-14 lg:h-14 lg:text-lg" />
            </button>

            <Fold open={open && !f}>
                <div className="px-4 pb-4 border-t border-border">
                    <div className="flex justify-between items-center pt-3 pb-1">
                        <p className="text-xs text-muted-foreground">Shown on the slip, the receipt and WhatsApp messages.</p>
                        <button type="button" aria-label="Edit shop profile" onClick={startEdit} className="pressable w-9 h-9 rounded-full hover:bg-muted active:bg-muted flex items-center justify-center text-ink-2">
                            <Pencil size={17} />
                        </button>
                    </div>
                    {PROFILE_FIELDS.map(([key, label]) => (
                        <div key={key} className="py-2 border-b border-border last:border-0 grid grid-cols-[9rem_1fr] gap-2 text-sm">
                            <span className="text-muted-foreground">{label}</span>
                            <span className={shop[key] ? 'font-medium break-words' : 'text-muted-foreground italic'}>{shop[key] || 'Not set'}</span>
                        </div>
                    ))}
                </div>
            </Fold>

            <Fold open={!!f}>{f && (
                <div className="px-4 pb-4 border-t border-border space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={() => logoInput.current?.click()} className="relative" aria-label="Change logo">
                            <Logo src={f.logo} name={f.shop_name} />
                            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center border-2 border-card"><Pencil size={12} /></span>
                        </button>
                        <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={pickLogo} />
                        <div className="text-sm">
                            <button type="button" className="font-medium text-brand-ink block" onClick={() => logoInput.current?.click()}>{f.logo ? 'Change logo' : 'Add logo'}</button>
                            {f.logo && <button type="button" className="text-muted-foreground" onClick={() => setF({ ...f, logo: null })}>Remove logo</button>}
                        </div>
                    </div>
                    <Field label="Shop name"><Input value={f.shop_name || ''} onChange={set('shop_name')} /></Field>
                    {PROFILE_FIELDS.map(([key, label, inputMode, placeholder]) => (
                        <Field key={key} label={label}>
                            <Input value={f[key] || ''} onChange={set(key)} inputMode={inputMode || undefined} placeholder={placeholder} />
                        </Field>
                    ))}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button variant="outline" onClick={() => setF(null)}>Cancel</Button>
                        <Button loading={save.isPending} disabled={!f.shop_name?.trim() || save.isPending} onClick={() => save.mutate(body())}>Save</Button>
                    </div>
                </div>
            )}</Fold>
        </div>
    );
}
