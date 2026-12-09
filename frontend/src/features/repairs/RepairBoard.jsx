import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Loading } from '@/shared/components';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { get, patch } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { STATUS_STYLE, rupee, shortDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import RepairDetail from '@/features/repairs/RepairDetail';

const COLUMNS = [
    { status: 'received', title: 'Received', limit: 100 },
    { status: 'in_repair', title: 'In Repair', limit: 100 },
    { status: 'ready', title: 'Ready', limit: 100 },
    { status: 'delivered', title: 'Delivered', limit: 15, hint: 'Latest 15' },
];
const OPEN = ['received', 'in_repair', 'ready'];

function BoardCard({ r, onOpen }) {
    const open = OPEN.includes(r.status);
    return (
        <button draggable={open} onClick={() => onOpen(r.id)}
            onDragStart={(e) => { e.dataTransfer.setData('text/plain', JSON.stringify({ id: r.id, status: r.status })); e.dataTransfer.effectAllowed = 'move'; }}
            className={cn('item-in w-full text-left bg-card border border-border rounded-xl p-3 hover:border-primary/40 hover:shadow-sm transition-shadow',
                open && 'cursor-grab active:cursor-grabbing')}>
            <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm">#{r.token}</span>
                <span className="text-xs text-muted-foreground">{shortDate(r.created_at)}</span>
            </div>
            <p className="font-semibold text-sm mt-1 truncate">{r.phone_model}</p>
            <p className="text-xs text-muted-foreground truncate">{r.problem}</p>
            <div className="flex items-center justify-between gap-2 mt-2">
                <span className="flex items-center gap-1.5 min-w-0 text-xs">
                    <Avatar name={r.retailer_name || r.customer_name || r.phone_model} className="w-6 h-6 text-[10px]" />
                    <span className="truncate">{r.retailer_name ? `🏪 ${r.retailer_name}` : r.customer_name || '-'}</span>
                </span>
                <span className="text-xs font-semibold tabular-nums whitespace-nowrap">{r.total ? rupee(r.total) : r.estimate ? `Est. ${rupee(r.estimate)}` : ''}</span>
            </div>
            {r.note && r.status === 'in_repair' && <p className="text-[11px] text-amber-700 mt-1.5 truncate">Note: {r.note}</p>}
        </button>
    );
}

function Column({ col, q, onOpen, onDrop }) {
    const [over, setOver] = useState(false);
    const { data = [], isLoading } = useQuery({
        queryKey: ['/repairs', 'board', col.status, q],
        queryFn: () => get('/repairs', { status: col.status, q, limit: col.limit }),
    });
    return (
        <section onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); try { onDrop(JSON.parse(e.dataTransfer.getData('text/plain')), col.status); } catch { /* not a card */ } }}
            className={cn('flex flex-col min-h-0 rounded-2xl bg-muted/40 border-2 transition-colors', over ? 'border-primary/50 bg-secondary' : 'border-transparent')}>
            <header className="flex items-center justify-between px-3 pt-3 pb-2">
                <span className={cn('text-xs font-bold px-2.5 py-1 rounded-full', STATUS_STYLE[col.status])}>{col.title}</span>
                <span className="text-xs text-muted-foreground font-semibold">{col.hint || data.length}</span>
            </header>
            <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-2">
                {isLoading ? <Loading rows={2} /> : data.length === 0
                    ? <p className="text-xs text-muted-foreground text-center py-6">{col.status === 'delivered' ? 'Drop here to deliver' : 'Nothing here'}</p>
                    : data.map((r) => <BoardCard key={r.id} r={r} onOpen={onOpen} />)}
            </div>
        </section>
    );
}

/** Computer only: open repairs as columns. Drag a card to change its status;
 * dropping on Delivered opens the repair with the Deliver box (amount needed). */
export default function RepairBoard({ q }) {
    const [openId, setOpenId] = useState(null);
    const [deliverId, setDeliverId] = useState(null);
    const move = useSave(({ id, status }) => patch(`/repairs/${id}`, { status }), { success: 'Status changed' });
    const drop = (card, to) => {
        if (card.status === to || !OPEN.includes(card.status)) return;
        if (to === 'delivered') { setDeliverId(card.id); setOpenId(card.id); return; }
        move.mutate({ id: card.id, status: to });
    };
    const close = () => { setOpenId(null); setDeliverId(null); };
    return (
        <>
            <div className="grid grid-cols-4 gap-3 h-[calc(100dvh-17rem)] min-h-[420px]">
                {COLUMNS.map((col) => <Column key={col.status} col={col} q={q} onOpen={setOpenId} onDrop={drop} />)}
            </div>
            <Sheet open={!!openId} onOpenChange={(v) => !v && close()}>
                <SheetContent side="right" aria-describedby={undefined} className="w-[min(720px,92vw)] sm:max-w-none overflow-y-auto bg-background p-6 pt-12 [&_button[aria-label='Back']]:hidden">
                    <SheetTitle className="sr-only">Repair</SheetTitle>
                    {openId && <RepairDetail key={openId} id={openId} startDeliver={deliverId === openId} />}
                </SheetContent>
            </Sheet>
        </>
    );
}
