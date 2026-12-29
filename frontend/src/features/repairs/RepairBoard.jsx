import { useEffect, useRef, useState } from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { Avatar, ListBody, ListLoading, StatusBadge } from '@/shared/components';
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet';
import { rupee, shortDate } from '@/shared/lib/format';
import { lessMotion } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';
import RepairDetail from '@/features/repairs/RepairDetail';
import { useBoardColumn, useMoveRepair } from '@/features/repairs/api';

const COLUMNS = [
    { status: 'received', title: 'Received', limit: 100 },
    { status: 'in_repair', title: 'In Repair', limit: 100 },
    { status: 'ready', title: 'Ready', limit: 100 },
    { status: 'delivered', title: 'Delivered', limit: 15, hint: 'Latest 15' },
];
const OPEN = ['received', 'in_repair', 'ready'];
const BOARD = { queryKey: ['/repairs', 'board'] };

function BoardCard({ r, onOpen, onDrag, dragged, lit }) {
    const open = OPEN.includes(r.status);
    return (
        <button draggable={open} data-id={r.id} onClick={() => onOpen(r.id)}
            onDragStart={(e) => { e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => onDrag(r)); }}
            onDragEnd={() => onDrag(null)}
            className={cn('item-in lift w-full text-left border rounded-xl p-3',
                lit ? 'bg-brand-soft border-brand' : 'bg-card border-border hover:border-input',
                open && 'cursor-grab active:cursor-grabbing', dragged && 'opacity-40')}>
            <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">#{r.token}</span>
                <span className="text-xs text-muted-foreground">{shortDate(r.created_at)}</span>
            </div>
            <p className="font-medium text-sm mt-1 truncate">{r.phone_model}</p>
            <p className="text-xs text-muted-foreground truncate">{r.problem}</p>
            <div className="flex items-center justify-between gap-2 mt-2">
                <span className="flex items-center gap-1.5 min-w-0 text-xs">
                    <Avatar name={r.retailer_name || r.customer_name || r.phone_model} className="w-6 h-6 text-[10px]" />
                    {r.retailer_name && <Store size={12} className="flex-shrink-0 text-muted-foreground" aria-label="Retailer" />}
                    <span className="truncate">{r.retailer_name || r.customer_name || '-'}</span>
                </span>
                <span className="text-xs font-medium tabular-nums whitespace-nowrap">{r.total ? rupee(r.total) : r.estimate ? `Est. ${rupee(r.estimate)}` : ''}</span>
            </div>
            {r.note && r.status === 'in_repair' && <p className="text-[11px] text-warning mt-1.5 truncate">Note: {r.note}</p>}
        </button>
    );
}

/** moved: a card that was just dropped. It already stands at its place in the new
 * column (newest first, like the server's list), and the column scrolls to it.
 * lit: that card stays coloured for a moment. */
function Column({ col, q, dragged, moved, lit, onOpen, onDrag, onDrop }) {
    const [over, setOver] = useState(false);
    const list = useRef(null);
    const query = useBoardColumn({ status: col.status, q, limit: col.limit });
    const rows = (query.data || []).filter((r) => r.id !== moved?.id);
    const landed = moved?.status === col.status && moved.id;
    if (landed) {
        const at = rows.findIndex((r) => r.created_at < moved.created_at);
        rows.splice(at < 0 ? rows.length : at, 0, moved);
    }
    useEffect(() => {
        if (landed) list.current.querySelector(`[data-id="${landed}"]`)?.scrollIntoView({ block: 'nearest', behavior: lessMotion() ? 'auto' : 'smooth' });
    }, [landed]);
    const takes = dragged && dragged.status !== col.status;
    return (
        <section onDragOver={(e) => { if (takes) { e.preventDefault(); setOver(true); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
            onDrop={(e) => { e.preventDefault(); setOver(false); if (takes) onDrop(dragged, col.status); }}
            className={cn('flex flex-col min-h-0 rounded-2xl border-2 transition-colors', over && takes ? 'border-brand bg-brand-soft' : takes ? 'border-dashed border-input bg-muted' : 'border-transparent bg-muted')}>
            <header className="flex items-center justify-between px-3 pt-3 pb-2">
                <StatusBadge status={col.status} label={col.title} />
                <span className="text-xs text-muted-foreground font-medium tabular-nums">{col.hint || (query.data ? rows.length : '')}</span>
            </header>
            <div ref={list} className="flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
                <ListBody query={query} count={rows.length} className="space-y-2" loading={<ListLoading rows={3} box="divide-y-0 space-y-2" rowClass="h-[118px] lg:h-[118px] bg-card border border-border rounded-xl" />}
                    empty={<p className="text-xs text-muted-foreground text-center py-6">{col.status === 'delivered' ? 'Drop here to deliver' : 'Nothing here'}</p>}>
                    {rows.map((r) => <BoardCard key={r.id} r={r} onOpen={onOpen} onDrag={onDrag} dragged={dragged?.id === r.id} lit={lit === r.id} />)}
                </ListBody>
            </div>
        </section>
    );
}

/** Computer only: open repairs as columns. Drag a card to change its status;
 * dropping on Delivered opens the repair with the Deliver box (amount needed). */
export default function RepairBoard({ q }) {
    const qc = useQueryClient();
    const [openId, setOpenId] = useState(null);
    const [deliverId, setDeliverId] = useState(null);
    const [dragged, setDragged] = useState(null);
    const [moved, setMoved] = useState(null);
    const [lit, setLit] = useState(null);
    useEffect(() => {
        const off = lit && setTimeout(() => setLit(null), 1800);
        return () => clearTimeout(off);
    }, [lit]);
    const move = useMoveRepair();

    // The dropped card stays in its new column until the saved lists are here
    const reading = useIsFetching(BOARD);
    const saved = move.isSuccess && moved;
    useEffect(() => { if (saved && !qc.isFetching(BOARD)) setMoved(null); }, [saved, reading, qc]);

    const drop = (card, to) => {
        setDragged(null);
        if (!OPEN.includes(card.status)) return;
        if (to === 'delivered') { setDeliverId(card.id); setOpenId(card.id); return; }
        setMoved({ ...card, status: to });
        setLit(card.id);
        move.mutate({ id: card.id, status: to }, { onError: () => setMoved(null) });
    };
    const close = () => { setOpenId(null); setDeliverId(null); };
    return (
        <>
            <div className="grid grid-cols-4 gap-3 h-[calc(100dvh-14.5rem)] min-h-[420px]">
                {COLUMNS.map((col) => <Column key={col.status} col={col} q={q} dragged={dragged} moved={moved} lit={lit} onOpen={setOpenId} onDrag={setDragged} onDrop={drop} />)}
            </div>
            <Sheet open={!!openId} onOpenChange={(v) => !v && close()}>
                <SheetContent aria-describedby={undefined} className="w-[min(720px,92vw)] sm:max-w-none overflow-y-auto bg-background p-6 pt-12 [&_button[aria-label='Back']]:hidden">
                    <SheetTitle className="sr-only">Repair</SheetTitle>
                    {openId && <RepairDetail key={openId} id={openId} startDeliver={deliverId === openId} />}
                </SheetContent>
            </Sheet>
        </>
    );
}
