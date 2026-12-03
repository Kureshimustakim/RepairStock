import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { get } from './api';
import { getErrorMessage } from '../utils/errors';

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: () => get('/catalog/meta'), staleTime: 5 * 60_000 });
export const useShop = () => useQuery({ queryKey: ['shop'], queryFn: () => get('/shop/profile'), staleTime: 5 * 60_000 });

export function partTypeLabel(meta, key) {
    return meta?.part_types?.find((p) => p.key === key)?.label || key;
}

/**
 * A save button helper: runs fn, shows the error message from the server,
 * and refreshes every list afterwards (so balances and counts stay right).
 */
export function useSave(fn, { success, onDone } = {}) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: fn,
        onSuccess: (data, vars) => {
            qc.invalidateQueries();
            if (success) toast.success(typeof success === 'function' ? success(data) : success);
            onDone?.(data, vars);
        },
        onError: (e) => toast.error(getErrorMessage(e, 'Could not save')),
    });
}
