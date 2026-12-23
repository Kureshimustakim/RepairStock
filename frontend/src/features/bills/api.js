/**
 * Sale bills and purchases: every server call the bill screens make.
 * kind is 'sale' or 'purchase'.
 */
import { useQuery } from '@tanstack/react-query';
import { get, post } from '@/shared/api/client';
import { usePagedList, useSave } from '@/shared/api/queries';

export const BILLS_PAGE = 50;

export const billPath = (kind) => (kind === 'sale' ? '/sales' : '/purchases');

/** filters: q, date_from, date_to, status. */
export const useBillList = (kind, filters) => usePagedList({
    queryKey: [billPath(kind), 'list', filters.q, filters.date_from, filters.date_to, filters.status],
    path: billPath(kind), params: filters, pageSize: BILLS_PAGE,
});

/** Count and total of every matching bill, not only the pages loaded. */
export const useBillTotals = (kind, filters) => useQuery({
    queryKey: [billPath(kind), 'totals', filters.q, filters.date_from, filters.date_to, filters.status],
    queryFn: () => get(`${billPath(kind)}/totals`, filters),
});

export const useBill = (kind, id) => useQuery({ queryKey: [billPath(kind), id], queryFn: () => get(`${billPath(kind)}/${id}`) });

export const useCancelBill = (kind, id) => useSave(() => post(`${billPath(kind)}/${id}/cancel`), {
    success: 'Cancelled. Stock, ledger and money were reversed.',
});

export const useSaveBill = (kind, onDone) => useSave((body) => post(billPath(kind), body), {
    success: (b) => `${kind === 'sale' ? 'Bill' : 'Purchase'} #${b.bill_no} saved`, onDone,
});

/** The retailer part price of a stock part (empty when it has none). */
export const fetchRetailerPrice = (stockId) => get(`/catalog/stock/${stockId}/price`, { customer_type: 'retailer' }).catch(() => ({}));
