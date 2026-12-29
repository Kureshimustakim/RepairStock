/** Computer top bar: a search button that opens one box searching repairs,
 * retailers, suppliers and bills together. "/" opens it; arrows move; Enter
 * opens a result; Esc closes. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Search, Store, Truck, Wrench, X } from 'lucide-react';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get } from '@/shared/api/client';
import { IconCircle } from '@/shared/components';
import { STATUS_LABEL, rupee, shortDate } from '@/shared/lib/format';
import { usePresence } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';

const safe = (p) => p.catch(() => []); // one failing list must not hide the others

async function searchAll(q) {
    const [repairs, retailers, suppliers, sales, purchases] = await Promise.all([
        safe(get('/repairs', { q, limit: 5 })),
        safe(get('/retailers', { q })),
        safe(get('/suppliers', { q })),
        safe(get('/sales', { q, limit: 4 })),
        safe(get('/purchases', { q, limit: 4 })),
    ]);
    return [
        { title: 'Repairs', Icon: Wrench, items: repairs.map((r) => ({
            href: `/repairs/${r.id}`, label: `#${r.token} · ${r.phone_model}`,
            sub: `${r.retailer_name || r.customer_name || ''} · ${STATUS_LABEL[r.status] || r.status}`,
        })) },
        { title: 'Retailers', Icon: Store, items: retailers.slice(0, 5).map((p) => ({ href: `/retailers/${p.id}`, label: p.name, sub: `${p.mobile || 'No mobile'} · ${rupee(p.balance)}` })) },
        { title: 'Suppliers', Icon: Truck, items: suppliers.slice(0, 5).map((p) => ({ href: `/suppliers/${p.id}`, label: p.name, sub: `${p.mobile || 'No mobile'} · ${rupee(p.balance)}` })) },
        { title: 'Sales & purchases', Icon: FileText, items: [
            ...sales.map((b) => ({ href: `/sales/${b.id}`, label: `Sale #${b.bill_no} · ${b.retailer_name || ''}`, sub: `${shortDate(b.date)} · ${rupee(b.total)}${b.status === 'cancelled' ? ' · Cancelled' : ''}` })),
            ...purchases.map((b) => ({ href: `/purchases/${b.id}`, label: `Purchase #${b.bill_no} · ${b.supplier_name || ''}`, sub: `${shortDate(b.date)} · ${rupee(b.total)}${b.status === 'cancelled' ? ' · Cancelled' : ''}` })),
        ] },
    ].filter((g) => g.items.length > 0);
}

export const GlobalSearch = forwardRef(function GlobalSearch(_, ref) {
    const navigate = useNavigate();
    const input = useRef(null);
    const box = useRef(null);
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false); // 'key': opened from the keyboard, so without waiting
    const [hi, setHi] = useState(0);
    const panel = usePresence(open, 130);
    const dq = useDebounced(q.trim(), 250);
    useImperativeHandle(ref, () => ({ focus: () => { setOpen('key'); input.current?.focus(); } }));
    useEffect(() => { if (open) { setQ(''); input.current?.focus(); } }, [open]);

    const { data: groups = [], isFetching } = useQuery({ queryKey: ['search', dq], queryFn: () => searchAll(dq), enabled: dq.length > 0, staleTime: 15000 });
    const flat = groups.flatMap((g) => g.items);
    useEffect(() => setHi(0), [dq]);

    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [open]);

    const close = () => setOpen(false);
    const go = (item) => { if (!item) return; navigate(item.href); close(); };
    const onKey = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setHi((i) => Math.min(i + 1, flat.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
        else if (e.key === 'Enter') { e.preventDefault(); go(flat[hi]); }
        else if (e.key === 'Escape') { e.stopPropagation(); if (q) setQ(''); else close(); }
    };
    let n = -1; // running index across groups, for the highlighted row

    return (
        <div ref={box} className="relative">
            <button onClick={() => setOpen((v) => !v)} aria-label="Search everything" title="Search (/)" aria-expanded={open}
                className={cn('pressable h-10 flex items-center gap-2 pl-3 pr-2 rounded-full text-sm font-medium border',
                    open ? 'bg-primary border-primary text-primary-foreground' : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-input')}>
                <Search size={17} /> <span className="hidden xl:inline">Search</span>
                <kbd className={cn('font-sans text-[11px] font-medium rounded-md px-1.5 py-0.5 border', open ? 'border-primary-foreground/30' : 'border-border bg-muted')}>/</kbd>
            </button>
            {panel.here && (
                <div ref={panel.ref} data-instant={open === 'key' || undefined} className="menu-pop origin-top-right absolute right-0 top-full mt-2 w-[540px] bg-popover rounded-3xl shadow-float p-2 z-50">
                    <div className="relative">
                        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
                            onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) close(); }}
                            placeholder="Search repairs, people, bills…" aria-label="Search everything"
                            className="w-full h-12 pl-11 pr-10 rounded-2xl bg-muted text-sm outline-none" />
                        {q && <button aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground"><X size={15} /></button>}
                    </div>
                    <div className="max-h-[60vh] overflow-y-auto">
                    {!dq ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground text-center">Type a token, name, phone, model or bill number.</p>
                    ) : groups.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground text-center">{isFetching ? 'Searching…' : `Nothing found for “${dq}”.`}</p>
                    ) : groups.map(({ title, Icon, items }) => (
                        <div key={title} className="pt-2">
                            <p className="px-3 pb-1 text-[13px] font-medium text-ink-2">{title}</p>
                            {items.map((item) => {
                                n += 1;
                                const i = n;
                                return (
                                    <button key={item.href} onMouseEnter={() => setHi(i)} onClick={() => go(item)}
                                        className={cn('w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left', hi === i ? 'bg-muted' : '')}>
                                        <IconCircle icon={Icon} size={15} className="w-8 h-8" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-medium truncate">{item.label}</span>
                                            <span className="block text-xs text-muted-foreground truncate">{item.sub}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                    </div>
                </div>
            )}
        </div>
    );
});
