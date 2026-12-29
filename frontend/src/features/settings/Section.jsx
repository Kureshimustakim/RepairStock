import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Fold, IconCircle } from '@/shared/components';
import { cn } from '@/shared/lib/utils';

/** A settings row with an icon; tap to open its content below. */
export function Section({ icon, title, subtitle, children }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border-b border-border last:border-0">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted active:bg-muted">
                <IconCircle icon={icon} />
                <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-medium leading-snug">{title}</span>
                    {subtitle && <span className="block text-[13px] text-muted-foreground truncate">{subtitle}</span>}
                </span>
                <ChevronDown size={18} aria-hidden="true" className={cn('text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
            </button>
            <Fold open={open} className="px-4 pt-1 pb-4">{children}</Fold>
        </div>
    );
}
