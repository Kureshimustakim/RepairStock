import { useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Badge } from '@/shared/components/layout';

/** One money entry on its own: the amount, its details, where it came from, and
 * Cancel. A tap on an entry opens it, so the list itself stays calm.
 * entry: { title, amount, cancelled, rows: [[name, text], ...],
 *          open: { text, go }, cancel: { text, go } }; null = closed. */
export function EntrySheet({ entry, onClose }) {
    const kept = useRef(null); // still readable while the sheet moves away
    if (entry) kept.current = entry;
    const e = kept.current;
    return (
        <Dialog open={!!entry} onOpenChange={(v) => !v && onClose()}>
            {e && (
                <DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
                    <DialogHeader><DialogTitle>{e.title}</DialogTitle></DialogHeader>
                    <p className="-mt-1 flex items-center gap-2.5 text-[28px] leading-9 font-bold tracking-[-0.02em]">{e.amount} {e.cancelled && <Badge className="tracking-normal">Cancelled</Badge>}</p>
                    <dl className="border-y border-border divide-y divide-border text-sm">
                        {e.rows.filter(([, text]) => text).map(([name, text]) => (
                            <div key={name} className="flex justify-between gap-5 py-2.5">
                                <dt className="text-muted-foreground flex-shrink-0">{name}</dt>
                                <dd className="min-w-0 text-right break-words tabular-nums">{text}</dd>
                            </div>
                        ))}
                    </dl>
                    {(e.open || e.cancel) && (
                        <div className="grid grid-flow-col auto-cols-fr gap-2">
                            {e.cancel && (
                                <Button variant="outline" className="h-10 text-destructive border-destructive/40 hover:bg-destructive-soft active:bg-destructive-soft" onClick={e.cancel.go}>
                                    <X aria-hidden="true" /> {e.cancel.text}
                                </Button>
                            )}
                            {e.open && <Button className="h-10" onClick={e.open.go}>{e.open.text} <ArrowUpRight aria-hidden="true" /></Button>}
                        </div>
                    )}
                </DialogContent>
            )}
        </Dialog>
    );
}
