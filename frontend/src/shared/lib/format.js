// Money is paise everywhere (100 paise = 1 rupee); the screen shows rupees.

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,25,000 for whole rupees, ₹1,250.50 when there are paise (always two digits). */
export function rupee(paise) {
    const p = Math.round(paise || 0);
    const value = p / 100;
    const fmt = p % 100 === 0 ? inr : inrPaise;
    return `${value < 0 ? '-' : ''}₹${fmt.format(Math.abs(value))}`;
}

/** Big amounts the Indian way: ₹1.25 L, ₹2.4 Cr. */
export function rupeeShort(paise) {
    const value = (paise || 0) / 100;
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2).replace(/\.?0+$/, '')} Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2).replace(/\.?0+$/, '')} L`;
    return rupee(paise);
}

/** "1,250.50" -> 125050. Empty -> 0. Junk -> NaN. */
export function toPaise(text) {
    const cleaned = String(text ?? '').replace(/[,₹\s]/g, '');
    if (cleaned === '') return 0;
    if (!/^-?\d*(\.\d{0,2})?$/.test(cleaned)) return NaN;
    return Math.round(parseFloat(cleaned) * 100);
}

/** 125050 -> "1250.5" for filling an input. */
export function paiseToInput(paise) {
    if (!paise) return '';
    return String(paise / 100);
}

export function shortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function todayISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function monthStartISO() {
    return `${todayISO().slice(0, 8)}01`;
}

export function monthName(yyyyMm) {
    const [y, m] = yyyyMm.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export const MODE_LABEL = { cash: 'Cash', gpay: 'GPay' };

// Repair status badges (DESIGN.md): soft background + strong text from the tokens
export const STATUS_STYLE = {
    received: 'bg-primary-soft text-foreground',
    in_repair: 'bg-warning-soft text-warning',
    ready: 'bg-success-soft text-success',
    delivered: 'bg-muted text-ink-2',
    returned: 'bg-destructive-soft text-destructive',
};

/** The solid colour of each status, for dots and bars. */
export const STATUS_DOT = {
    received: 'bg-foreground',
    in_repair: 'bg-warning',
    ready: 'bg-success',
    delivered: 'bg-muted-foreground',
    returned: 'bg-destructive',
};

export const STATUS_LABEL = {
    received: 'Received', in_repair: 'In Repair', ready: 'Ready', delivered: 'Delivered', returned: 'Returned',
};

export const LEDGER_KIND = {
    opening: 'Opening balance', sale: 'Sale', repair: 'Repair', purchase: 'Purchase',
    payment: 'Payment', reversal: 'Cancelled', opening_fix: 'Opening balance corrected',
};

/** A retailer as the owner knows them: "Shop | Owner" (just the shop when no owner is saved). */
export const partyName = (p) => (p ? (p.owner_name ? `${p.name} | ${p.owner_name}` : p.name) : undefined);
