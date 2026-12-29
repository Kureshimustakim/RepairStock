/**
 * Retailers and suppliers: every server call the party screens make.
 * type is 'retailer' or 'supplier'.
 */
import { useQuery } from '@tanstack/react-query';
import { get, post, put } from '@/shared/api/client';
import { keepRows, usePagedList, useSave } from '@/shared/api/queries';

export const LEDGER_PAGE = 100;

export const partyPath = (type) => (type === 'retailer' ? '/retailers' : '/suppliers');

/** One party read once (not cached), e.g. for its balance right now. */
export const fetchParty = (type, id) => get(`${partyPath(type)}/${id}`);

/** One party, cached (id may be empty until known). */
export const useParty = (type, id) => useQuery({
    queryKey: [partyPath(type), id], queryFn: () => get(`${partyPath(type)}/${id}`), enabled: !!id,
});

/** show: 'all', 'due' (only with a balance) or 'inactive'. Retailers also get
 * last_at, the time of their newest entry, for the Most recent sort. */
export function useParties(type, { q, show }) {
    const path = partyPath(type);
    return useQuery({
        queryKey: [path, q, show],
        placeholderData: keepRows([path]),
        queryFn: () => get(path, { q, with_balance: show === 'due', inactive: show === 'inactive', last_entry: type === 'retailer' }),
    });
}

/** The account page: party, summary and ledger lines, page by page. */
export function usePartyLedger(type, id) {
    const path = partyPath(type);
    return usePagedList({
        queryKey: [path, id, 'ledger'], path: `${path}/${id}/ledger`, pageSize: LEDGER_PAGE, linesOf: (page) => page.lines,
    });
}

/** Add (body has opening_balance) or edit (party given) a retailer or supplier. */
export function useSaveParty(type, party, onDone) {
    const path = partyPath(type);
    return useSave((body) => (party ? put(`${path}/${party.id}`, body) : post(path, body)), { success: 'Saved', onDone });
}

export function useFixOpening(type, party, onDone) {
    return useSave((openingBalance) => put(`${partyPath(type)}/${party.id}/opening`, { opening_balance: openingBalance }), {
        success: 'Opening balance corrected', onDone,
    });
}

/** Turns an active party inactive, or an inactive one active again. */
export function useToggleActive(type, party, onDone) {
    const inactive = party?.active === false;
    return useSave(() => put(`${partyPath(type)}/${party.id}/active`, { active: inactive }), {
        success: inactive ? 'Active again' : 'Made inactive', onDone,
    });
}
