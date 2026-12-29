/**
 * Repairs: every server call the repair screens make. Pages use these hooks
 * and only show things; the rules for saving live on the server.
 */
import { useQuery } from '@tanstack/react-query';
import { del, get, patch, post } from '@/shared/api/client';
import { keepRows, usePagedList, useSave, useSeen } from '@/shared/api/queries';

export const REPAIRS_PAGE = 30;

/** The repairs list (phone and computer list view), page by page. */
export const useRepairList = ({ status, q, enabled = true }) => usePagedList({
    queryKey: ['/repairs', status, q], path: '/repairs', params: { status, q }, pageSize: REPAIRS_PAGE, filters: true, enabled,
});

/** One column of the computer board. */
export const useBoardColumn = ({ status, q, limit }) => useQuery({
    queryKey: ['/repairs', 'board', status, q],
    placeholderData: keepRows(['/repairs']),
    queryFn: () => get('/repairs', { status, q, limit }),
});

export const useRepair = (id) => useQuery({ queryKey: ['/repairs', id], queryFn: () => get(`/repairs/${id}`), placeholderData: useSeen('/repairs', id) });

/** The phone password is only read when the owner taps Show. */
export const fetchRepairPassword = async (id) => (await get(`/repairs/${id}/password`)).password;

/** No message at the top: the repair's own page opens and says it is saved. */
export const useCreateRepair = (onDone) => useSave((body) => post('/repairs', body), { onDone });

/** Board drag and drop: change the status of any repair. */
export const useMoveRepair = () => useSave(({ id, status }) => patch(`/repairs/${id}`, { status }), { success: 'Status changed' });

/** Everything that can be done on one repair's page. */
export function useRepairActions(id, { onDelivered, onUndone } = {}) {
    return {
        update: useSave((body) => patch(`/repairs/${id}`, body), { success: 'Saved' }),
        addPart: useSave((stockId) => post(`/repairs/${id}/parts`, { stock_id: stockId, qty: 1 }), { success: 'Part added from stock' }),
        removePart: useSave((partId) => del(`/repairs/${id}/parts/${partId}`), { success: 'Part put back in stock' }),
        deliver: useSave((body) => post(`/repairs/${id}/deliver`, body), { success: 'Delivered', onDone: onDelivered }),
        undoDeliver: useSave(() => post(`/repairs/${id}/undo-delivery`), {
            success: 'Delivery undone. The repair is Ready again.', onDone: onUndone,
        }),
        returnPhone: useSave(() => post(`/repairs/${id}/return`), { success: 'Returned without repair. Parts went back to stock.' }),
    };
}
