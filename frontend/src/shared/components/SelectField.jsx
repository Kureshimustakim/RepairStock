import { useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/lib/utils';

/** options: [[value, label], ...]. Opens a sheet with big rows and a tick;
 * long lists (more than 8) get a search box. */
function ChoiceSheet({ open, onOpenChange, title, options, value, onPick }) {
    const [q, setQ] = useState('');
    const list = q ? options.filter(([, label]) => String(label).toLowerCase().includes(q.toLowerCase())) : options;
    return (
        <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setQ(''); }}>
            <DialogContent className="sm:max-w-sm flex flex-col">
                <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                {options.length > 8 && (
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-9 h-10" />
                    </div>
                )}
                <div className="-mx-2 overflow-y-auto">
                    {list.map(([v, label]) => (
                        <button key={String(v)} type="button" onClick={() => { onPick(v); onOpenChange(false); setQ(''); }}
                            className={cn('w-full flex items-center justify-between gap-3 px-3 h-12 rounded-xl text-left transition-colors',
                                v === value ? 'bg-secondary font-medium' : 'hover:bg-muted')}>
                            <span className="truncate">{label}</span>
                            {v === value && <Check size={18} className="text-primary flex-shrink-0" />}
                        </button>
                    ))}
                    {list.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">Nothing matches.</p>}
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** A dropdown that opens a ChoiceSheet instead of the phone's plain list. */
export function SelectField({ value, onChange, options, title = 'Choose', placeholder = 'Choose', disabled = false, className, 'aria-label': ariaLabel }) {
    const [open, setOpen] = useState(false);
    const current = options.find(([v]) => v === value);
    return (
        <>
            <button type="button" disabled={disabled} onClick={() => setOpen(true)} aria-label={ariaLabel}
                className={cn('w-full h-11 lg:h-10 px-3 flex items-center justify-between gap-2 rounded-xl border border-input bg-card text-base lg:text-sm text-left disabled:bg-muted disabled:text-muted-foreground hover:bg-muted/60', className)}>
                <span className={cn('truncate', !current && 'text-[hsl(var(--placeholder))]')}>{current ? current[1] : placeholder}</span>
                <ChevronDown size={18} className="text-muted-foreground flex-shrink-0" aria-hidden="true" />
            </button>
            <ChoiceSheet open={open} onOpenChange={setOpen} title={title} options={options} value={value} onPick={onChange} />
        </>
    );
}
