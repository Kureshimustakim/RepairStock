import { get } from '@/shared/api/client';
import { MODE_LABEL, rupee } from '@/shared/lib/format';
import { askConfirm } from '@/shared/lib/confirm';

/**
 * Before money goes out: if Cash or GPay would go below zero, ask the owner.
 * Returns true to continue. Never blocks when the balance can't be read.
 */
export async function confirmBalance(mode, amount) {
    if (!mode || !amount || amount <= 0) return true;
    try {
        const balances = await get('/payments/balances');
        const now = balances[mode] ?? 0;
        const after = now - amount;
        if (after < 0) {
            return askConfirm({
                title: `${MODE_LABEL[mode]} will go minus`,
                message: `${MODE_LABEL[mode]} balance is ${rupee(now)}.\nAfter this it will be ${rupee(after)}.`,
                confirmText: 'Continue',
            });
        }
    } catch {
        // Could not check: let the owner continue.
    }
    return true;
}

/** Red for a minus balance. */
export const balanceClass = (paise) => (paise < 0 ? 'text-destructive' : '');
