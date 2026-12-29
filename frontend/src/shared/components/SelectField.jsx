import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { fieldLook } from '@/shared/ui/input';
import { SearchBox } from '@/shared/components/form';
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
                    <SearchBox value={q} onChange={setQ} />
                )}
                <div className="-mx-2 overflow-y-auto">
                    {list.map(([v, label]) => (
                        <button key={String(v)} type="button" onClick={() => { onPick(v); onOpenChange(false); setQ(''); }}
                            className={cn('w-full flex items-center justify-between gap-3 px-3 h-11 rounded-xl text-left text-[15px] transition-colors',
                                v === value ? 'bg-brand-soft font-medium' : 'hover:bg-muted active:bg-muted')}>
                            <span className="truncate">{label}</span>
                            {v === value && <Check size={18} className="text-brand-ink flex-shrink-0" aria-hidden="true" />}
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
                className={cn(fieldLook, 'flex items-center justify-between gap-2 text-left', className)}>
                <span className={cn('truncate', !current && 'text-placeholder')}>{current ? current[1] : placeholder}</span>
                <ChevronDown size={18} className="text-muted-foreground flex-shrink-0" aria-hidden="true" />
            </button>
            <ChoiceSheet open={open} onOpenChange={setOpen} title={title} options={options} value={value} onPick={onChange} />
        </>
    );
}
