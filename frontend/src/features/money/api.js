/**
 * Money: Cash / GPay entries, payments from retailers and to suppliers,
 * expenses, owner money and transfers. Every server call the money screens make.
 */
import { useQuery } from '@tanstack/react-query';
import { get, post } from '@/shared/api/client';
import { keepRows, usePagedList, useSave } from '@/shared/api/queries';

export const PAYMENTS_PAGE = 100;

export const useMoneySummary = ({ from, to }) => useQuery({
    queryKey: ['/payments/summary', from, to],
    queryFn: () => get('/payments/summary', { date_from: from, date_to: to }),
    placeholderData: keepRows(['/payments/summary']),
});

/** mode: '' (both), 'cash' or 'gpay'. */
export const usePayments = ({ from, to, mode }) => usePagedList({
    queryKey: ['/payments', from, to, mode], path: '/payments',
    params: { date_from: from, date_to: to, mode }, pageSize: PAYMENTS_PAGE, filters: true,
});

/** Cancel an entry with a reversing entry (the original stays in history). */
export const useCancelPayment = (success = 'Payment cancelled') => useSave((paymentId) => post(`/payments/${paymentId}/cancel`), { success });

export const useOwnerMoney = (onDone) => useSave((body) => post('/payments/owner', body), { success: 'Saved', onDone });

export const useTransfer = (onDone) => useSave((body) => post('/payments/transfer', body), { success: 'Transfer saved', onDone });

/** A retailer pays the shop, or the shop pays a supplier. The page itself says it is saved. */
export const usePartyPayment = (type, onDone) => useSave(
    (body) => post(type === 'retailer' ? '/payments/receive' : '/payments/pay-supplier', body), { onDone },
);

export const useAddExpense = (onDone) => useSave((body) => post('/payments/expense', body), { success: 'Expense saved', onDone });
