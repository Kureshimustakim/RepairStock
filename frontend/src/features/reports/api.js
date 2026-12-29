/** Reports: every server call the reports screen makes (each read only). */
import { useQuery } from '@tanstack/react-query';
import { get } from '@/shared/api/client';
import { keepRows } from '@/shared/api/queries';

const useReport = (name, params) => useQuery({
    queryKey: params ? [`/reports/${name}`, params.from, params.to] : [`/reports/${name}`],
    queryFn: () => get(`/reports/${name}`, params ? { date_from: params.from, date_to: params.to } : undefined),
    placeholderData: keepRows([`/reports/${name}`]),
});

export const useOutstanding = () => useReport('outstanding');
export const useStockValue = () => useReport('stock-value');
export const useLowStock = () => useReport('low-stock');
export const useLossReport = (from, to) => useReport('loss', { from, to });
export const useExpenseReport = (from, to) => useReport('expenses', { from, to });
