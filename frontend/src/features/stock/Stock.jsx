import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Boxes, Download, LayoutList, Plus, Table2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Empty, Loading, PageHeader, SearchBox, StickyTop, selectClass, useDebounced } from '@/shared/components';
import { NewPartForm } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort, todayISO } from '@/shared/lib/format';
import { saveCsvText } from '@/shared/lib/files';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import StockItem from '@/features/stock/StockItem';
import Damaged from '@/features/stock/Damaged';

const VIEW_KEY = 'rs_stock_view';
const SORT_OPTIONS = [
    ['category:asc', 'Category'], ['company:asc', 'Company'], ['model:asc', 'Model'],
    ['count:asc', 'Count (lowest first)'], ['count:desc', 'Count (highest first)'], ['value:desc', 'Value (highest first)'],
];

function countClass(row) {
    if (row.count === 0) return 'text-red-700';
    if (row.low_limit > 0 && row.count <= row.low_limit) return 'text-amber-700';
    return '';
}

/** Stock as a List (one line per item) or a Table (Excel-like columns). */
export default function Stock() {
    const { data: meta } = useMeta();
    const [params, setParams] = useSearchParams();
    const tab = params.get('tab') || 'stock';
    const low = params.get('low') === '1';
    const [view, setViewState] = useState(() => localStorage.getItem(VIEW_KEY) || 'list');
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [company, setCompany] = useState('');
    const [sort, setSort] = useState({ by: 'category', desc: false });
    const [selected, setSelected] = useState(null);
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const { data = [], isLoading } = useQuery({
        queryKey: ['/catalog/stock', dq, partType, company, low],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, company, low, limit: 2000 }),
        enabled: tab === 'stock',
    });

    const setView = (v) => { localStorage.setItem(VIEW_KEY, v); setViewState(v); };
    const order = useMemo(() => Object.fromEntries((meta?.part_types || []).map((p, i) => [p.key, i])), [meta]);
    const rows = useMemo(() => {
        const text = (r) => [r.company, r.model_name, r.mark, r.quality].join(' ').toLowerCase();
        const keyOf = {
            category: (r) => [String(order[r.part_type] ?? 99).padStart(2, '0'), text(r)].join(' '),
            company: (r) => [r.company, r.model_name, String(order[r.part_type] ?? 99).padStart(2, '0'), r.mark, r.quality].join(' ').toLowerCase(),
            model: (r) => [r.model_name, r.company, String(order[r.part_type] ?? 99).padStart(2, '0'), r.mark, r.quality].join(' ').toLowerCase(),
            count: (r) => r.count,
            value: (r) => r.total_cost,
        }[sort.by];
        return [...data].sort((a, b) => {
            const x = keyOf(a);
            const y = keyOf(b);
            const cmp = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
            return sort.desc ? -cmp : cmp;
        });
    }, [data, sort, order]);

    const totalValue = data.reduce((s, r) => s + r.total_cost, 0);
    const totalCount = data.reduce((s, r) => s + r.count, 0);
    const exportCsv = () => {
        const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
        const lines = [['Category', 'Company', 'Model', 'Mark', 'Quality', 'Count', 'Avg cost', 'Value']];
        rows.forEach((r) => lines.push([partTypeLabel(meta, r.part_type), r.company || '', r.model_name, r.mark || '', r.quality || '',
            r.count, (r.avg_cost / 100).toFixed(2), (r.total_cost / 100).toFixed(2)]));
        lines.push(['Total', '', '', '', '', totalCount, '', (totalValue / 100).toFixed(2)]);
        saveCsvText(`stock-${todayISO()}.csv`, lines.map((l) => l.map(cell).join(',')).join('\n') + '\n');
    };
    const pickSort = (by) => setSort((s) => ({ by, desc: s.by === by ? !s.desc : false }));
    const SortMark = ({ by }) => (sort.by === by ? (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />) : null);
    const th = (by, label, right = false) => (
        <th className={cn('p-2.5 font-medium whitespace-nowrap', right ? 'text-right' : 'text-left')}>
            {by ? <button className={cn('inline-flex items-center gap-1', sort.by === by && 'text-foreground font-semibold')} onClick={() => pickSort(by)}>{label} <SortMark by={by} /></button> : label}
        </th>
    );

    return (
        <div className="space-y-4">
            <PageHeader title="Stock" subtitle={tab === 'stock' ? `${totalCount} pieces · ${rupeeShort(totalValue)} at cost` : 'Damaged parts'}
                actions={tab === 'stock' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Part</Button>} />
            <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                    <Chip active={tab === 'stock'} onClick={() => setParams({})}>Stock</Chip>
                    <Chip active={tab === 'damaged'} onClick={() => setParams({ tab: 'damaged' })}>Damaged parts</Chip>
                </div>
                {tab === 'stock' && (
                    <div className="flex rounded-xl border border-border overflow-hidden text-sm font-semibold">
                        {[['list', 'List', LayoutList], ['table', 'Table', Table2]].map(([key, label, Icon]) => (
                            <button key={key} onClick={() => setView(key)}
                                className={cn('flex items-center gap-1 px-3 h-9', view === key ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                                <Icon size={15} /> {label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {tab === 'damaged' ? <Damaged /> : (
                <>
                    <StickyTop className="space-y-3 -mb-1">
                    <SearchBox value={q} onChange={setQ} placeholder="Search company, model, mark or quality" />
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                        <Chip active={low} onClick={() => setParams(low ? {} : { low: '1' })}>Low stock</Chip>
                        <Chip active={!partType} onClick={() => setPartType('')}>All categories</Chip>
                        {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                    </div>
                    </StickyTop>
                    <div className="grid grid-cols-2 gap-2">
                        <select className={selectClass} value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Company">
                            <option value="">All companies</option>
                            {meta?.companies?.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select className={selectClass} value={SORT_OPTIONS.some(([v]) => v === `${sort.by}:${sort.desc ? 'desc' : 'asc'}`) ? `${sort.by}:${sort.desc ? 'desc' : 'asc'}` : ''} aria-label="Sort by"
                            onChange={(e) => { const [by, dir] = e.target.value.split(':'); setSort({ by, desc: dir === 'desc' }); }}>
                            <option value="" disabled hidden>Sort: custom</option>
                            {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>Sort: {label}</option>)}
                        </select>
                    </div>

                    {rows.length > 0 && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>{rows.length} items</span>
                            <button onClick={exportCsv} className="inline-flex items-center gap-1 font-semibold text-primary px-2 h-8 rounded-lg hover:bg-muted">
                                <Download size={15} aria-hidden="true" /> Export CSV
                            </button>
                        </div>
                    )}
                    {isLoading ? <Loading /> : rows.length === 0 ? (
                        <Empty icon={Boxes} text={low ? 'No part is below its low-stock limit.' : q || partType || company ? 'No part matches.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'}>
                            {!low && !q && !partType && !company && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add part</Button>}
                        </Empty>
                    ) : view === 'list' ? (
                        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                            {rows.map((row) => (
                                <button key={row.id} onClick={() => setSelected(row)} className="item-in w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50 active:bg-muted transition-colors">
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold truncate">
                                            {[partTypeLabel(meta, row.part_type), [row.company, row.model_name].filter(Boolean).join(' '), row.mark, row.quality].filter(Boolean).join(' · ')}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">Avg {rupee(row.avg_cost)} · Value {rupee(row.total_cost)}</span>
                                    </span>
                                    <span className={cn('min-w-[2.75rem] h-9 px-2 rounded-full bg-muted flex items-center justify-center text-base font-bold tabular-nums', countClass(row))}>{row.count}</span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                            <table className="w-full text-sm min-w-[680px]">
                                <thead className="bg-muted/50 text-xs text-muted-foreground">
                                    <tr>
                                        {th('category', 'Category')}{th('company', 'Company')}{th('model', 'Model')}{th(null, 'Mark')}{th(null, 'Quality')}
                                        {th('count', 'Count', true)}{th(null, 'Avg cost', true)}{th('value', 'Value', true)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} onClick={() => setSelected(row)} className="item-in border-t border-border hover:bg-muted/50 cursor-pointer">
                                            <td className="p-2.5 whitespace-nowrap">{partTypeLabel(meta, row.part_type)}</td>
                                            <td className="p-2.5 whitespace-nowrap">{row.company || '-'}</td>
                                            <td className="p-2.5 whitespace-nowrap font-semibold">{row.model_name}</td>
                                            <td className="p-2.5 whitespace-nowrap">{row.mark || '-'}</td>
                                            <td className="p-2.5 whitespace-nowrap">{row.quality || '-'}</td>
                                            <td className={cn('p-2.5 text-right font-bold tabular-nums', countClass(row))}>{row.count}</td>
                                            <td className="p-2.5 text-right tabular-nums">{rupee(row.avg_cost)}</td>
                                            <td className="p-2.5 text-right tabular-nums">{rupee(row.total_cost)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-muted/50 font-semibold">
                                    <tr className="border-t border-border">
                                        <td className="p-2.5" colSpan={5}>Total</td>
                                        <td className="p-2.5 text-right tabular-nums">{rows.reduce((s, r) => s + r.count, 0)}</td>
                                        <td className="p-2.5" />
                                        <td className="p-2.5 text-right tabular-nums">{rupee(rows.reduce((s, r) => s + r.total_cost, 0))}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </>
            )}

            <StockItem row={selected} onClose={() => setSelected(null)} />
            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Add part</DialogTitle></DialogHeader>
                    <NewPartForm withCount onSaved={() => setAdding(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
