import { Check, Undo2 } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

const STEPS = [['received', 'Received'], ['in_repair', 'In repair'], ['ready', 'Ready'], ['delivered', 'Delivered']];

/** Received → In repair → Ready → Delivered, with the current step lit.
 * A phone returned without repair shows "Returned" as the last step. */
export default function RepairProgress({ status }) {
    const returned = status === 'returned';
    const steps = returned ? [...STEPS.slice(0, 3), ['returned', 'Returned']] : STEPS;
    const current = returned ? 3 : Math.max(0, steps.findIndex(([key]) => key === status));

    return (
        <ol className="item-in bg-card border border-border rounded-2xl px-3 py-4 flex items-start" aria-label="Repair progress">
            {steps.map(([key, label], i) => {
                const done = i < current || (i === current && (key === 'delivered' || returned));
                const now = i === current;
                return (
                    <li key={key} className="flex-1 flex flex-col items-center relative" aria-current={now ? 'step' : undefined}>
                        {i > 0 && (
                            <span aria-hidden="true" className={cn('absolute top-4 right-1/2 w-full h-0.5 -z-0 transition-colors duration-300',
                                i <= current ? (returned && i === 3 ? 'bg-destructive/40' : 'bg-primary') : 'bg-border')} />
                        )}
                        <span className={cn('relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-colors duration-300',
                            returned && i === 3 ? 'bg-destructive text-destructive-foreground'
                                : done ? 'bg-primary text-primary-foreground'
                                    : now ? 'bg-card text-primary ring-2 ring-primary'
                                        : 'bg-muted text-muted-foreground')}>
                            {returned && i === 3 ? <Undo2 size={14} /> : done ? <Check size={15} strokeWidth={3} /> : i + 1}
                        </span>
                        <span className={cn('mt-1.5 text-[11px] text-center leading-tight', now ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>{label}</span>
                    </li>
                );
            })}
        </ol>
    );
}
