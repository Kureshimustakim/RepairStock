/**
 * Stock, prices and damaged parts: every server call the stock screens make.
 */
import { useQuery } from '@tanstack/react-query';
import { del, get, post, put } from '@/shared/api/client';
import { keepRows, useSave } from '@/shared/api/queries';

/** The whole stock list (filtered on the server, sorted on the page). */
export const useStockList = ({ q, partType, company, low, enabled = true }) => useQuery({
    queryKey: ['/catalog/stock', q, partType, company, low],
    queryFn: () => get('/catalog/stock', { q, part_type: partType, company, low, limit: 2000 }),
    placeholderData: keepRows(['/catalog/stock']),
    enabled,
});

/** One stock part: its latest numbers, its history and its price entry.
 * id may be empty while nothing is open. */
export function useStockPart(id) {
    const enabled = !!id;
    const current = useQuery({ queryKey: ['/catalog/stock', 'one', id], queryFn: () => get(`/catalog/stock/${id}`), enabled });
    const history = useQuery({ queryKey: ['/catalog/stock', id, 'history'], queryFn: () => get(`/catalog/stock/${id}/history`), enabled });
    const priceEntry = useQuery({ queryKey: ['/catalog/prices', 'stock', id], queryFn: () => get(`/catalog/stock/${id}/price-entry`), enabled });
    return { current, history, priceEntry };
}

/** Everything that can be changed on one stock part. Each save takes its body. */
export function useStockPartActions(id, { onPriceSaved, onSaved, onAdjusted } = {}) {
    return {
        savePrice: useSave((body) => put('/catalog/prices', body), { success: 'Price saved', onDone: onPriceSaved }),
        saveName: useSave((body) => put(`/catalog/stock/${id}/details`, body), { success: 'Part name saved', onDone: onSaved }),
        saveLow: useSave((lowLimit) => put(`/catalog/stock/${id}`, { low_limit: lowLimit }), { success: 'Low-stock limit saved', onDone: onSaved }),
        adjust: useSave((body) => post(`/catalog/stock/${id}/adjust`, body), { success: 'Count corrected', onDone: onAdjusted }),
        damage: useSave((body) => post('/damaged', { stock_id: id, ...body }), { success: 'Damaged part recorded', onDone: onSaved }),
    };
}

/** The price list. */
export const usePrices = ({ q, partType }) => useQuery({
    queryKey: ['/catalog/prices', q, partType],
    queryFn: () => get('/catalog/prices', { q, part_type: partType }),
    placeholderData: keepRows(['/catalog/prices']),
});

export function usePriceActions({ onDone } = {}) {
    return {
        save: useSave((body) => put('/catalog/prices', body), { success: 'Price saved', onDone }),
        remove: useSave((id) => del(`/catalog/prices/${id}`), { success: 'Price removed', onDone }),
    };
}

/** state: 'waiting' (for the supplier) or the other damaged lists. */
export const useDamaged = (state) => useQuery({ queryKey: ['/damaged', state], queryFn: () => get('/damaged', { state }), placeholderData: keepRows(['/damaged']) });

export function useDamagedActions() {
    return {
        replaced: useSave((id) => post(`/damaged/${id}/replaced`), { success: 'Back in stock' }),
        loss: useSave((id) => post(`/damaged/${id}/loss`), { success: 'Marked as loss' }),
    };
}
