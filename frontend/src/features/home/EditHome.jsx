import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Equal } from 'lucide-react';
import { PageHeader } from '@/shared/components';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { DEFAULT_LAYOUT, HOME_CARDS, readHomeLayout, saveHomeLayout } from '@/features/home/homeLayout';

const ROW = 58; // every row is this tall, so a drag distance maps to a place in the list
const NAME = Object.fromEntries(HOME_CARDS);

function move(list, from, to) {
    const next = [...list];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return next;
}

function Switch({ on, label, onChange }) {
    return (
        <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
            className={cn('relative w-11 h-[26px] rounded-full flex-shrink-0 transition-colors duration-200', on ? 'bg-primary' : 'bg-input')}>
            <span aria-hidden="true" className={cn('absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 [transition-timing-function:var(--ease-out-soft)]', on && 'translate-x-[18px]')} />
        </button>
    );
}

/** Phone: choose the order of the Home cards and hide the ones not needed. Saves at once. */
export default function EditHome() {
    const navigate = useNavigate();
    const [layout, setLayoutState] = useState(readHomeLayout);
    const [drag, setDrag] = useState(null); // { id, from, startY, dy }
    const [said, setSaid] = useState('');

    const setLayout = (next) => { setLayoutState(next); saveHomeLayout(next); };
    const { order, hidden } = layout;
    const last = order.length - 1;
    const target = drag ? Math.min(last, Math.max(0, drag.from + Math.round(drag.dy / ROW))) : -1;

    const place = (id, to) => {
        const from = order.indexOf(id);
        if (to < 0 || to > last || to === from) return;
        setLayout({ ...layout, order: move(order, from, to) });
        setSaid(`${NAME[id]} moved to place ${to + 1} of ${order.length}`);
    };

    // Drag by the handle: the row follows the finger, the others make room.
    const start = (e, id) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ id, from: order.indexOf(id), startY: e.clientY, dy: 0 });
    };
    const follow = (e) => {
        if (!drag) return;
        const top = -drag.from * ROW;
        const bottom = (last - drag.from) * ROW;
        setDrag({ ...drag, dy: Math.min(bottom, Math.max(top, e.clientY - drag.startY)) });
    };
    const drop = () => {
        if (!drag) return;
        place(drag.id, target);
        setDrag(null);
    };

    // How far each row is pushed while another row is dragged over it.
    const shift = (i) => {
        if (!drag || i === drag.from) return 0;
        if (drag.from < target && i > drag.from && i <= target) return -ROW;
        if (drag.from > target && i < drag.from && i >= target) return ROW;
        return 0;
    };

    return (
        <div className="max-w-md">
            <PageHeader title="Edit home" back="/" />
            <p className="-mt-2 mb-3 px-1 text-[13px] leading-[19px] text-muted-foreground">
                Drag <Equal size={14} className="inline align-[-2px]" aria-label="the handle" /> to change the order. Turn off the cards you don't need. Saved on this phone only.
            </p>
            <ul className="bg-card rounded-3xl px-4 py-1" aria-label="Home cards">
                {order.map((id, i) => {
                    const on = !hidden.includes(id);
                    const dragging = drag?.id === id;
                    return (
                        <li key={id}
                            style={{ height: ROW, transform: `translateY(${dragging ? drag.dy : shift(i)}px)` }}
                            className={cn('relative flex items-center gap-3 bg-card',
                                i < last && 'border-b border-border',
                                dragging ? 'z-10 rounded-2xl shadow-lg -mx-2 px-2' : drag && 'transition-transform duration-200 [transition-timing-function:var(--ease-out-soft)]')}>
                            <button type="button" aria-label={`Move ${NAME[id]}, place ${i + 1} of ${order.length}. Use the up and down arrow keys.`}
                                onPointerDown={(e) => start(e, id)} onPointerMove={follow} onPointerUp={drop} onPointerCancel={() => setDrag(null)}
                                onKeyDown={(e) => {
                                    if (e.key === 'ArrowUp') { e.preventDefault(); place(id, i - 1); }
                                    if (e.key === 'ArrowDown') { e.preventDefault(); place(id, i + 1); }
                                }}
                                className={cn('-ml-2 w-10 h-10 flex items-center justify-center rounded-full text-placeholder touch-none select-none',
                                    dragging ? 'cursor-grabbing text-foreground' : 'cursor-grab hover:bg-muted')}>
                                <Equal size={20} aria-hidden="true" />
                            </button>
                            <span className={cn('flex-1 text-[15px] truncate', !on && 'text-muted-foreground')}>{NAME[id]}</span>
                            <Switch on={on} label={`Show ${NAME[id]}`}
                                onChange={(show) => setLayout({ ...layout, hidden: show ? hidden.filter((h) => h !== id) : [...hidden, id] })} />
                        </li>
                    );
                })}
            </ul>
            <p className="sr-only" aria-live="polite">{said}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
                <Button className="h-10" onClick={() => { setLayout(DEFAULT_LAYOUT); setSaid('Home cards reset to the first order'); }}>Reset</Button>
                <Button className="h-10" onClick={() => navigate('/', { replace: true })}>Done</Button>
            </div>
        </div>
    );
}
