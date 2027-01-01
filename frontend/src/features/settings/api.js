/** Settings: every server call the settings cards make. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { axiosInstance, del, get, post, put } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { replaceToken } from '@/shared/api/session';
import { getErrorMessage } from '@/shared/lib/errors';
import { IMPORT_TIMEOUT_MS } from '@/shared/config';

export const useCategories = () => useQuery({ queryKey: ['/catalog/categories'], queryFn: () => get('/catalog/categories') });

export function useCategoryActions({ onSaved } = {}) {
    return {
        // key given: rename an existing category; no key: add a new one.
        save: useSave(({ key, ...body }) => (key ? put(`/catalog/categories/${key}`, body) : post('/catalog/categories', body)), {
            success: 'Category saved', onDone: onSaved,
        }),
        remove: useSave((key) => del(`/catalog/categories/${key}`), { success: 'Category deleted' }),
    };
}

export const useOpeningBalances = () => useQuery({ queryKey: ['/payments/opening'], queryFn: () => get('/payments/opening') });

export const useSaveOpening = () => useSave((body) => put('/payments/opening', body), { success: 'Opening balances saved' });

/** Other phones and computers are logged out; this one keeps going with the new token. */
export const useChangePassword = (onDone) => useSave(async (body) => {
    const res = await post('/auth/change-password', body);
    if (res?.access_token) replaceToken(res.access_token);
    return res;
}, { success: 'Password changed', onDone });

export const useSaveShopProfile = (onDone) => useSave((body) => put('/shop/profile', body), { success: 'Shop profile saved', onDone });

const IMPORTED = {
    retailers: ['retailer added', 'retailers added'],
    suppliers: ['supplier added', 'suppliers added'],
    stock: ['part added to stock', 'parts added to stock'],
};

/** "45 parts added to stock" */
export const importedText = (kind, n) => `${n.toLocaleString('en-IN')} ${IMPORTED[kind][n === 1 ? 0 : 1]}`;

/** The server said no, so nothing was saved. Any other failure (no answer, too slow) may have been saved all the same. */
export const wasRefused = (error) => error.response?.status >= 400 && error.response.status < 500;

/** Send a CSV file to import: mutate(file). Gives { saved, errors }, for stock also { pieces, value };
 * nothing is saved when there are errors. The page shows the result, the short
 * message is for an owner who has moved on to another page meanwhile. */
export function useImport(kind) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async (file) => {
            const form = new FormData();
            form.append('file', file);
            return (await axiosInstance.post(`/data/import/${kind}`, form, { timeout: IMPORT_TIMEOUT_MS })).data;
        },
        onSuccess: (res) => (res.errors.length ? toast.error('Nothing was saved. Some rows are wrong.') : toast.success(importedText(kind, res.saved))),
        onError: (e) => toast.error(wasRefused(e) ? getErrorMessage(e, 'Nothing was saved') : `Not sure if the file was saved. Look in ${kind} first.`),
        onSettled: () => qc.invalidateQueries(), // also after a failure: it may have been saved all the same
    });
}
