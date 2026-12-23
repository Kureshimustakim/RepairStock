import { toPaise } from '@/shared/lib/format';

/**
 * The Deliver box sums: what is charged, what is paid now, and what is wrong
 * (empty when it can be saved). A direct customer pays the whole amount.
 */
export function deliveryCheck({ finalText, paidText, isRetailer }) {
    const finalAmount = toPaise(finalText);
    const paidAmount = isRetailer ? toPaise(paidText) : finalAmount;
    const error = Number.isNaN(finalAmount) ? 'Enter a valid final amount'
        : Number.isNaN(paidAmount) ? 'Enter a valid amount'
            : paidAmount > finalAmount ? 'Paid now is more than the final amount' : '';
    return { finalAmount, paidAmount, error };
}
