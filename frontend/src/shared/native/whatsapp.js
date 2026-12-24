import { Capacitor, registerPlugin } from '@capacitor/core';
import { toast } from 'sonner';
import { rupee } from '@/shared/lib/format';

// Native helper (SaveFilePlugin.java) that opens WhatsApp or WhatsApp
// Business directly, with a message or a PDF ready to send.
const SaveFile = registerPlugin('SaveFile');

const PREF_KEY = 'rs_whatsapp_app';

/** Saved choice on this device: 'whatsapp', 'business' or '' (ask every time). */
export const getWhatsAppPref = () => localStorage.getItem(PREF_KEY) || '';
export const setWhatsAppPref = (value) => {
    if (value) localStorage.setItem(PREF_KEY, value);
    else localStorage.removeItem(PREF_KEY);
};

// The chooser dialog (WhatsAppChooser in App.js) registers itself here.
let openChooser = null;
export function registerWhatsAppChooser(fn) {
    openChooser = fn;
    return () => { if (openChooser === fn) openChooser = null; };
}

/** Which app to use: the saved choice, the only one installed, or ask. */
async function pickApp() {
    let installed = { whatsapp: true, business: true };
    try {
        installed = await SaveFile.whatsappApps();
    } catch {
        // Older app build without the check: assume both and let Android decide.
    }
    if (!installed.whatsapp && !installed.business) {
        toast.error('WhatsApp is not installed on this phone');
        return null;
    }
    const pref = getWhatsAppPref();
    if (pref && installed[pref]) return pref;
    if (installed.whatsapp !== installed.business) return installed.whatsapp ? 'whatsapp' : 'business';
    if (!openChooser) return 'whatsapp';
    const answer = await openChooser(); // { app, remember } or null when closed
    if (!answer) return null;
    if (answer.remember) setWhatsAppPref(answer.app);
    return answer.app;
}

/** 10-digit Indian numbers get the 91 country code. */
export function waNumber(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length === 10 ? `91${digits}` : digits;
}

/** Opens the customer's chat with the text written; the owner taps Send. */
export async function openWhatsApp(phone, text) {
    const number = waNumber(phone);
    if (!Capacitor.isNativePlatform()) {
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank');
        return;
    }
    const app = await pickApp();
    if (!app) return;
    try {
        await SaveFile.whatsappText({ app, phone: number, text });
    } catch {
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank');
    }
}

function toBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return window.btoa(binary);
}

/**
 * Opens the customer's chat with the PDF attached. Returns false when it
 * could not (not on Android, no WhatsApp, closed the chooser) so the caller
 * can fall back to the normal share list.
 */
export async function sendFileOnWhatsApp(phone, data, fileName, text = '') {
    if (!Capacitor.isNativePlatform()) return false;
    const app = await pickApp();
    if (!app) return 'cancelled';
    try {
        await SaveFile.whatsappFile({ app, phone: waNumber(phone), data: toBase64(data), fileName, mimeType: 'application/pdf', text });
        return true;
    } catch {
        return false;
    }
}

const sign = (shop) => [shop?.shop_name, shop?.phone].filter(Boolean).join(', ');

export function tokenMessage(repair, shop) {
    const lines = [
        `Hello ${repair.customer_name || ''},`.trim(),
        `Your ${repair.phone_model} has been received for repair.`,
        `Token number: #${repair.token}`,
        `Problem: ${repair.problem}`,
    ];
    if (repair.estimate) lines.push(`Estimated amount: ${rupee(repair.estimate)} (final amount at delivery)`);
    lines.push('We will message you when it is ready.', '', sign(shop));
    return lines.join('\n');
}

export function readyMessage(repair, shop) {
    const lines = [
        `Hello ${repair.customer_name || ''},`.trim(),
        `Your ${repair.phone_model} (Token #${repair.token}) is ready. Please collect it.`,
    ];
    if (shop?.upi_id) lines.push(`Pay by UPI: ${shop.upi_id}`);
    lines.push('', sign(shop));
    return lines.join('\n');
}

/**
 * Retailer account message: entries, total, paid now, previous balance,
 * total outstanding and UPI ID.
 */
export function accountMessage({ retailerName, title, entries = [], total, paidNow = 0, previous, outstanding, shop }) {
    const lines = [`*${shop?.shop_name || 'RepairStock'}*`, `${title || 'Account update'} for ${retailerName}`, ''];
    // Ledger words instead of a minus sign: money taken off the account reads "Paid ₹500"
    entries.forEach((e) => lines.push(`${e.label}: ${e.amount < 0 ? `Paid ${rupee(-e.amount)}` : rupee(e.amount)}`));
    if (entries.length) lines.push('');
    if (total !== undefined) lines.push(`Total: ${rupee(total)}`);
    if (paidNow) lines.push(`Paid now: ${rupee(paidNow)}`);
    if (previous !== undefined) lines.push(`Previous balance: ${rupee(previous)}`);
    lines.push(`*Total outstanding: ${rupee(outstanding)}*`);
    if (shop?.upi_id) lines.push('', `UPI: ${shop.upi_id}`);
    return lines.join('\n');
}
