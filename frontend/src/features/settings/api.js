/** Settings: every server call the settings cards make. */
import { useQuery } from '@tanstack/react-query';
import { axiosInstance, del, get, post, put } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { replaceToken } from '@/shared/api/session';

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

/** Send an Excel / CSV file to import. Gives { saved, errors }; nothing is saved when there are errors. */
export async function importFile(kind, file) {
    const form = new FormData();
    form.append('file', file);
    return (await axiosInstance.post(`/data/import/${kind}`, form)).data;
}
