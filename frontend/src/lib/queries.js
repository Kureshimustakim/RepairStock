import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { get, isAlreadySaved, newSaveScope, withSaveScope } from './api';
import { getErrorMessage } from '../utils/errors';

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: () => get('/catalog/meta'), staleTime: 5 * 60_000 });
export const useShop = () => useQuery({ queryKey: ['shop'], queryFn: () => get('/shop/profile'), staleTime: 5 * 60_000 });

export function partTypeLabel(meta, key) {
    return meta?.part_types?.find((p) => p.key === key)?.label || key;
}

/**
 * A save button helper: runs fn, shows the error message from the server,
 * and refreshes every list afterwards (so balances and counts stay right).
 * Pressing it again after a timeout never saves the same thing twice
 * (see withSaveScope in api.js).
 */
export function useSave(fn, { success, onDone } = {}) {
    const qc = useQueryClient();
    const scope = useRef(null);
    if (!scope.current) scope.current = newSaveScope();
    return useMutation({
        mutationFn: (vars) => withSaveScope(scope.current, () => fn(vars)),
        onSuccess: (data, vars) => {
            scope.current = newSaveScope(); // the next save is a new one
            qc.invalidateQueries();
            if (success) toast.success(typeof success === 'function' ? success(data) : success);
            onDone?.(data, vars);
        },
        onError: (e) => {
            if (isAlreadySaved(e)) {
                // The first try reached the server after all.
                scope.current = newSaveScope();
                qc.invalidateQueries();
                toast.info('This was already saved. The lists are refreshed.');
                return;
            }
            toast.error(getErrorMessage(e, 'Could not save'));
        },
    });
}
