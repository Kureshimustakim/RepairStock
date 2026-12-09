import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** Click-to-sort table headers for the computer tables.
 * keys: { column: row => value }. Columns listed in `ascFirst` (names, text)
 * sort A→Z on the first click; the rest (dates, amounts) biggest first.
 * Returns the sorted rows and th(column, label, right) for the header cells. */
export function useSort(data, keys, ascFirst = []) {
    const [sort, setSort] = useState(null); // null = the order the server sent
    const key = sort && keys[sort.by];
    const rows = key ? [...data].sort((a, b) => {
        const x = key(a);
        const y = key(b);
        return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
    }) : data;
    const th = (by, label, right = false) => (
        <th className={cn('p-3 font-semibold whitespace-nowrap', right ? 'text-right' : 'text-left')}>
            <button onClick={() => setSort((s) => (s?.by === by ? { by, desc: !s.desc } : { by, desc: !ascFirst.includes(by) }))}
                className={cn('inline-flex items-center gap-1 hover:text-foreground', sort?.by === by && 'text-foreground')}>
                {label}{sort?.by === by && (sort.desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
            </button>
        </th>
    );
    return { rows, th };
}
