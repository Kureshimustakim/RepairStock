import { rupee } from './format';

/** Opens WhatsApp with the text written; the owner taps Send. */
export function openWhatsApp(phone, text) {
    const digits = String(phone || '').replace(/\D/g, '');
    const number = digits.length === 10 ? `91${digits}` : digits;
    const url = `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
}

const sign = (shop) => [shop?.shop_name, shop?.phone].filter(Boolean).join(', ');

export function tokenMessage(repair, shop) {
    return [
        `Hello ${repair.customer_name || ''},`.trim(),
        `Your ${repair.phone_model} has been received for repair.`,
        `Token number: #${repair.token}`,
        `Problem: ${repair.problem}`,
        'We will message you when it is ready.',
        '',
        sign(shop),
    ].join('\n');
}

export function readyMessage(repair, shop) {
    const lines = [
        `Hello ${repair.customer_name || ''},`.trim(),
        `Your ${repair.phone_model} (Token #${repair.token}) is ready. Please collect it.`,
    ];
    if (repair.total) lines.push(`Amount: ${rupee(repair.total)}`);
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
    entries.forEach((e) => lines.push(`${e.label}: ${rupee(e.amount)}`));
    if (entries.length) lines.push('');
    if (total !== undefined) lines.push(`Total: ${rupee(total)}`);
    if (paidNow) lines.push(`Paid now: ${rupee(paidNow)}`);
    if (previous !== undefined) lines.push(`Previous balance: ${rupee(previous)}`);
    lines.push(`*Total outstanding: ${rupee(outstanding)}*`);
    if (shop?.upi_id) lines.push('', `UPI: ${shop.upi_id}`);
    return lines.join('\n');
}
