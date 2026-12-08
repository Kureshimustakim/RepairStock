// Money is paise everywhere (100 paise = 1 rupee); the screen shows rupees.

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function rupee(paise) {
    const value = (paise || 0) / 100;
    return `${value < 0 ? '-' : ''}₹${inr.format(Math.abs(value))}`;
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

export const STATUS_STYLE = {
    received: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    in_repair: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    ready: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
    delivered: 'bg-muted text-muted-foreground',
    returned: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
};

export const STATUS_LABEL = {
    received: 'Received', in_repair: 'In Repair', ready: 'Ready', delivered: 'Delivered', returned: 'Returned',
};

export const LEDGER_KIND = {
    opening: 'Opening balance', sale: 'Parts bill', repair: 'Repair', purchase: 'Purchase',
    payment: 'Payment', reversal: 'Cancelled',
};
