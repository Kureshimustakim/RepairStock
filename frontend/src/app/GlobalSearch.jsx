/** Computer top bar: one box that searches repairs, retailers, suppliers and
 * bills together. "/" jumps here; arrows move; Enter opens; Esc closes. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Search, Store, Truck, Wrench, X } from 'lucide-react';
import { useDebounced } from '@/shared/components';
import { get } from '@/shared/api/client';
import { STATUS_LABEL, rupee, shortDate } from '@/shared/lib/format';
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
        { title: 'Bills', Icon: FileText, items: [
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
    const [open, setOpen] = useState(false);
    const [hi, setHi] = useState(0);
    const dq = useDebounced(q.trim(), 250);
    useImperativeHandle(ref, () => ({ focus: () => { input.current?.focus(); input.current?.select(); } }));

    const { data: groups = [], isFetching } = useQuery({ queryKey: ['search', dq], queryFn: () => searchAll(dq), enabled: dq.length > 0, staleTime: 15000 });
    const flat = groups.flatMap((g) => g.items);
    useEffect(() => setHi(0), [dq]);

    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    const go = (item) => { if (!item) return; navigate(item.href); setOpen(false); setQ(''); input.current?.blur(); };
    const onKey = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setHi((i) => Math.min(i + 1, flat.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
        else if (e.key === 'Enter') { e.preventDefault(); go(flat[hi]); }
        else if (e.key === 'Escape') { e.stopPropagation(); if (q) setQ(''); else { setOpen(false); input.current?.blur(); } }
    };
    const show = open && dq.length > 0;
    let n = -1; // running index across groups, for the highlighted row

    return (
        <div ref={box} className="relative w-[440px] max-w-[40vw]">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
                onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}
                placeholder="Search repairs, people, bills…" aria-label="Search everything"
                className="w-full h-10 pl-10 pr-16 rounded-xl bg-muted/60 border border-transparent text-sm outline-none transition-colors focus:bg-card focus:border-primary/40 focus:shadow-sm placeholder:text-muted-foreground" />
            {q
                ? <button aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground"><X size={15} /></button>
                : <kbd className="font-sans absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground border border-border rounded-md px-1.5 py-0.5 bg-card">/</kbd>}
            {show && (
                <div className="pop-in absolute left-0 right-0 top-full mt-2 bg-popover border border-border rounded-2xl shadow-premium-xl p-1.5 z-50 max-h-[70vh] overflow-y-auto">
                    {groups.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground text-center">{isFetching ? 'Searching…' : `Nothing found for “${dq}”.`}</p>
                    ) : groups.map(({ title, Icon, items }) => (
                        <div key={title} className="py-1">
                            <p className="px-3 pt-1 pb-1 text-[10px] font-bold tracking-[0.14em] text-muted-foreground">{title.toUpperCase()}</p>
                            {items.map((item) => {
                                n += 1;
                                const i = n;
                                return (
                                    <button key={item.href} onMouseEnter={() => setHi(i)} onClick={() => go(item)}
                                        className={cn('w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left', hi === i ? 'bg-secondary' : 'hover:bg-muted/60')}>
                                        <span className="w-8 h-8 rounded-lg bg-secondary text-primary flex items-center justify-center flex-shrink-0"><Icon size={15} /></span>
                                        <span className="min-w-0">
                                            <span className="block text-sm font-semibold truncate">{item.label}</span>
                                            <span className="block text-xs text-muted-foreground truncate">{item.sub}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});
