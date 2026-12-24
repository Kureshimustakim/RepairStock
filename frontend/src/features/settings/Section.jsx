import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** A settings row with an icon in its own soft colour; tap to open its content below. */
export function Section({ icon: Icon, tone = 'bg-muted text-ink-2', title, subtitle, children }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border-b border-[#ECEDF0] last:border-0">
            <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/50">
                <span className={cn('w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0', tone)}><Icon size={18} aria-hidden="true" /></span>
                <span className="flex-1 min-w-0">
                    <span className="block font-medium">{title}</span>
                    {subtitle && <span className="block text-xs text-muted-foreground truncate">{subtitle}</span>}
                </span>
                <ChevronDown size={18} className={cn('text-muted-foreground transition-transform', open && 'rotate-180')} />
            </button>
            {open && <div className="px-4 pb-4">{children}</div>}
        </div>
    );
}
