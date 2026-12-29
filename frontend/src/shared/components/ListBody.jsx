import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { LoadError } from '@/shared/components/layout';
import { ListLoading } from '@/shared/components/loading';
import { useSoftChange } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

/** Up to the first row, when the list was scrolled past it (it then stands right
 * under the search and filters that stay at the top). */
function toFirstRow(list) {
    let box = list.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!box) return;
    const bars = [...box.querySelectorAll('.stick-top')].filter((bar) => bar.parentElement.contains(list));
    const top = Math.max(box.getBoundingClientRect().top, ...bars.map((bar) => bar.getBoundingClientRect().bottom));
    const hidden = top - list.getBoundingClientRect().top;
    if (hidden > 0) box.scrollTop -= hidden;
}

/** The rows of a list in whatever state it is: loading, not loaded (with Retry),
 * nothing there, or the rows with "Load more" under them.
 *
 * When a tab or a filter changes (`id`), the rows from before stay, a little
 * paler, until the new ones are here. When that takes long, grey rows take over.
 *
 * query: what the list's hook gives. count: how many rows there are.
 * empty: shown when there are none. total: of how many, for "50 of 84".
 * loading: its shape while it loads. flush: the rows go to the edges of the card
 * around them (a table). */
export function ListBody({ query, id = '', count, empty = null, error, total, loading = <ListLoading />, flush = false, className, children }) {
    const waiting = !!query.isPlaceholderData;
    const [late, setLate] = useState(false);
    const box = useSoftChange(id, waiting);

    // Another filter or search starts at its first row
    const shown = useRef(id);
    useLayoutEffect(() => {
        if (waiting || shown.current !== id) toFirstRow(box.current);
        shown.current = id;
    }, [id, waiting, box]);

    useEffect(() => {
        if (!waiting) return undefined;
        const t = setTimeout(() => setLate(true), 1200);
        return () => { clearTimeout(t); setLate(false); };
    }, [waiting]);

    let body = children;
    if (query.isError && !count) body = <LoadError onRetry={() => query.refetch()} text={error} />;
    else if (query.isLoading || (waiting && (late || !count))) body = loading;
    else if (!count) body = empty;

    return (
        <div ref={box} aria-busy={waiting || undefined} className={cn('list-body', className)}>
            {body}
            {body === children && query.hasNextPage && (
                <div className={cn('text-center', flush ? 'border-t border-border py-3' : 'mt-4')}>
                    <Button variant="outline" loading={query.isFetchingNextPage} loadingText="Loading…" disabled={waiting} onClick={() => query.fetchNextPage()}>
                        Load more {total > count && <span className="font-normal text-muted-foreground tabular-nums">{count} of {total}</span>}
                    </Button>
                </div>
            )}
        </div>
    );
}
