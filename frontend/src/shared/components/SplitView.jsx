import { MousePointerClick } from 'lucide-react';
import { useIsDesktop } from '@/shared/hooks/useMedia';

/** Computer: the list on the left (its own scroll) and the chosen item on the
 * right, so the owner never leaves the list. Phone: the item when one is
 * chosen, otherwise the list, exactly as before.
 * fullWidthWhenEmpty: with nothing chosen, the list (e.g. a wide table) uses the whole width. */
export function SplitView({ list, detail, emptyText = 'Choose one from the list', fullWidthWhenEmpty = false }) {
    const desktop = useIsDesktop();
    if (!desktop || (fullWidthWhenEmpty && !detail)) return detail || list;
    return (
        <div className="grid grid-cols-[minmax(360px,420px)_minmax(0,1fr)] gap-6 items-start">
            <div className="sticky top-0 max-h-[calc(100dvh-8rem)] overflow-y-auto overflow-x-hidden pr-1 -mr-1">{list}</div>
            {/* The back arrow is not needed here: the list is right beside it */}
            <div className="min-w-0 [&_button[aria-label='Back']]:hidden">
                {detail || (
                    <div className="fade-in sticky top-0 h-[calc(100dvh-8rem)] flex flex-col items-center justify-center text-center rounded-3xl border-2 border-dashed border-border text-muted-foreground">
                        <span className="w-14 h-14 rounded-2xl bg-secondary text-primary flex items-center justify-center mb-3"><MousePointerClick size={26} /></span>
                        <p className="font-medium">{emptyText}</p>
                        <p className="text-sm mt-1">Its details open here.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
