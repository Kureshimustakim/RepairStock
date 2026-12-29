import { Undo2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

const STEPS = [['received', 'Received'], ['in_repair', 'In repair'], ['ready', 'Ready'], ['delivered', 'Delivered']];

/** Received → In repair → Ready → Delivered, with the current step lit. When the
 * status changes the line runs on to the new step and the tick is drawn.
 * A phone returned without repair shows "Returned" as the last step. */
export default function RepairProgress({ status }) {
    const returned = status === 'returned';
    const steps = returned ? [...STEPS.slice(0, 3), ['returned', 'Returned']] : STEPS;
    const current = returned ? 3 : Math.max(0, steps.findIndex(([key]) => key === status));

    return (
        <ol className="item-in bg-card border border-border rounded-2xl px-3 py-4 flex items-start" aria-label="Repair progress">
            {steps.map(([key, label], i) => {
                const back = returned && i === 3;
                const done = i < current || (i === current && key === 'delivered');
                const now = i === current;
                return (
                    <li key={i} className="flex-1 flex flex-col items-center relative" aria-current={now ? 'step' : undefined}>
                        {i > 0 && (
                            <span aria-hidden="true" className="absolute top-[15px] right-1/2 w-full h-0.5 bg-border">
                                <span className={cn('step-line block h-full', back ? 'bg-destructive/40' : 'bg-primary')} style={{ transform: `scaleX(${i <= current ? 1 : 0})` }} />
                            </span>
                        )}
                        <span data-on={done || undefined} className={cn('tick-box relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-[background-color,color,box-shadow] duration-300',
                            back ? 'bg-destructive text-destructive-foreground'
                                : done ? 'bg-primary text-primary-foreground'
                                    : now ? 'bg-card text-primary ring-2 ring-primary'
                                        : 'bg-muted text-muted-foreground')}>
                            {back ? <Undo2 size={14} aria-hidden="true" /> : <>
                                <span className={cn('transition-opacity duration-150', done && 'opacity-0')}>{i + 1}</span>
                                <svg viewBox="0 0 24 24" className="absolute w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
                                </svg>
                            </>}
                        </span>
                        <span className={cn('mt-1.5 text-[11px] text-center leading-tight transition-colors duration-300', now ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>{label}</span>
                    </li>
                );
            })}
        </ol>
    );
}
