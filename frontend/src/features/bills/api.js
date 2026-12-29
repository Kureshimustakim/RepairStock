/**
 * Sale bills and purchases: every server call the bill screens make.
 * kind is 'sale' or 'purchase'.
 */
import { useQuery } from '@tanstack/react-query';
import { get, post } from '@/shared/api/client';
import { keepRows, usePagedList, useSave, useSeen } from '@/shared/api/queries';

export const BILLS_PAGE = 50;

export const billPath = (kind) => (kind === 'sale' ? '/sales' : '/purchases');

/** filters: q, date_from, date_to, status. */
export const useBillList = (kind, filters) => usePagedList({
    queryKey: [billPath(kind), 'list', filters.q, filters.date_from, filters.date_to, filters.status],
    path: billPath(kind), params: filters, pageSize: BILLS_PAGE, filters: true,
});

/** Count and total of every matching bill, not only the pages loaded. */
export const useBillTotals = (kind, filters) => useQuery({
    queryKey: [billPath(kind), 'totals', filters.q, filters.date_from, filters.date_to, filters.status],
    queryFn: () => get(`${billPath(kind)}/totals`, filters),
    placeholderData: keepRows([billPath(kind)]),
});

/** The list has everything of a bill but its own day's balance (balance_after). */
export const useBill = (kind, id) => useQuery({
    queryKey: [billPath(kind), id], queryFn: () => get(`${billPath(kind)}/${id}`), placeholderData: useSeen(billPath(kind), id),
});

export const useCancelBill = (kind, id) => useSave(() => post(`${billPath(kind)}/${id}/cancel`), {
    success: 'Cancelled. Stock, ledger and money were reversed.',
});

/** No message at the top: the bill's own page opens and says it is saved. */
export const useSaveBill = (kind, onDone) => useSave((body) => post(billPath(kind), body), { onDone });

/** The retailer part price of a stock part (empty when it has none). */
export const fetchRetailerPrice = (stockId) => get(`/catalog/stock/${stockId}/price`, { customer_type: 'retailer' }).catch(() => ({}));
