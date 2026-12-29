import { useCallback, useRef } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { get, isAlreadySaved, newSaveScope, post, withSaveScope } from '@/shared/api/client';
import { getErrorMessage } from '@/shared/lib/errors';
import { downloadZip } from '@/shared/native/files';
import { todayISO } from '@/shared/lib/format';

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

/** When "Export my data" was last made (the backup reminder). */
export const useBackupStatus = () => useQuery({ queryKey: ['/data/backup-status'], queryFn: () => get('/data/backup-status'), staleTime: 60_000 });

export const BACKUP_REMIND_DAYS = 7;

export function backupText(status) {
    if (!status) return '';
    if (status.days === null || status.days === undefined) return 'Never backed up';
    if (status.days === 0) return 'Last backup: today';
    if (status.days === 1) return 'Last backup: yesterday';
    return `Last backup: ${status.days} days ago`;
}

/** Make the backup (Export my data) and refresh the reminder. */
export function useBackup() {
    const qc = useQueryClient();
    return async () => {
        // The reminder only resets once the file was really saved or shared.
        const saved = await downloadZip('/data/export?record=false', `repairstock-data-${todayISO()}.zip`);
        if (saved) {
            try { await post('/data/backup-done'); } catch { /* the file is saved; the reminder catches up next time */ }
        }
        qc.invalidateQueries({ queryKey: ['/data/backup-status'] });
    };
}

/** placeholderData for a list with filters: while the rows of a new filter load, the
 * ones from before stay (ListBody shows them paler) instead of an empty screen.
 * Only within the same list: never the sales among the purchases. */
export const keepRows = (queryKey) => (rows, before) => (before?.queryKey[0] === queryKey[0] ? rows : undefined);

/** What a list has already loaded about one item. A page opened from that list
 * shows it at once (placeholderData), until its own answer is in. */
export function useSeen(path, id) {
    const qc = useQueryClient();
    return useCallback(() => {
        let row;
        let newest = 0;
        qc.getQueryCache().findAll({ queryKey: [path] }).forEach(({ state: { data, dataUpdatedAt } }) => {
            const rows = data?.pages ? data.pages.flat() : data;
            const found = Array.isArray(rows) && dataUpdatedAt > newest && rows.find((x) => x?.id === id);
            if (found) { row = found; newest = dataUpdatedAt; }
        });
        return row;
    }, [qc, path, id]);
}

/**
 * A list read page by page ("Load more"): the usual infinite query, with
 * the skip/limit paging filled in. linesOf picks the rows out of one page
 * (for answers that carry more than a plain list). filters: it has filters or a
 * search, see keepRows.
 */
export function usePagedList({ queryKey, path, params = {}, pageSize, linesOf = (page) => page, filters = false, enabled = true }) {
    return useInfiniteQuery({
        queryKey,
        placeholderData: filters ? keepRows(queryKey) : undefined,
        queryFn: ({ pageParam = 0 }) => get(path, { ...params, skip: pageParam, limit: pageSize }),
        getNextPageParam: (last, all) => (linesOf(last).length === pageSize ? all.length * pageSize : undefined),
        initialPageParam: 0,
        enabled,
    });
}
