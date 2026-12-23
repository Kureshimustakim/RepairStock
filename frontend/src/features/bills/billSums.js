import { toPaise } from '@/shared/lib/format';

/** An empty rate / cost must be typed (0 is allowed if typed), never saved as Rs 0 by accident. */
export const priceMissing = (line) => String(line.price ?? '').trim() === '';

/**
 * The bill form sums: the total, what is paid now, and whether it can be
 * saved. A sale cannot sell more than is in stock.
 */
export function billSums({ lines, paid, party, isSale }) {
    const total = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (toPaise(l.price) || 0), 0);
    const paidPaise = toPaise(paid);
    const valid = !!party && lines.length > 0 && lines.every((l) => Number(l.qty) > 0 && !priceMissing(l) && !Number.isNaN(toPaise(l.price)))
        && !Number.isNaN(paidPaise) && paidPaise <= total
        && (!isSale || lines.every((l) => Number(l.qty) <= l.row.count));
    return { total, paidPaise, valid };
}

/** What Save sends for a sale or a purchase. */
export function billBody({ isSale, party, lines, paidPaise, mode, billRef }) {
    return {
        [isSale ? 'retailer_id' : 'supplier_id']: party.id,
        lines: lines.map((l) => ({ stock_id: l.row.id, qty: Number(l.qty), [isSale ? 'rate' : 'cost']: toPaise(l.price) })),
        paid_now: paidPaise, mode, ...(isSale ? {} : { bill_ref: billRef }),
    };
}
