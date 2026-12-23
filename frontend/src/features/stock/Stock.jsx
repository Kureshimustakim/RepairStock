import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Boxes, Download, LayoutList, Plus, SlidersHorizontal, Table2, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Empty, Loading, PageHeader, SearchBox, SelectField, StickyTop } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { NewPartForm } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { isDesktopNow } from '@/shared/hooks/useMedia';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort, todayISO } from '@/shared/lib/format';
import { saveCsvText } from '@/shared/native/files';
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
    const [view, setViewState] = useState(() => localStorage.getItem(VIEW_KEY) || (isDesktopNow() ? 'table' : 'list'));
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [company, setCompany] = useState('');
    const [sort, setSort] = useState({ by: 'category', desc: false });
    const [selected, setSelected] = useState(null);
    const [adding, setAdding] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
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
            {by ? <button className={cn('inline-flex items-center gap-1', sort.by === by && 'text-foreground font-medium')} onClick={() => pickSort(by)}>{label} <SortMark by={by} /></button> : label}
        </th>
    );

    const sortValue = `${sort.by}:${sort.desc ? 'desc' : 'asc'}`;
    const sortLabel = (SORT_OPTIONS.find(([v]) => v === sortValue) || [null, 'Custom'])[1];
    const activeFilters = [
        low && { key: 'low', label: 'Low stock', clear: () => setParams({}) },
        partType && { key: 'cat', label: partTypeLabel(meta, partType), clear: () => setPartType('') },
        company && { key: 'co', label: company, clear: () => setCompany('') },
        sortValue !== 'category:asc' && { key: 'sort', label: `Sort: ${sortLabel}`, clear: () => setSort({ by: 'category', desc: false }) },
    ].filter(Boolean);
    const clearAll = () => { setParams({}); setPartType(''); setCompany(''); setSort({ by: 'category', desc: false }); };
    const iconBtn = (active) => cn('pressable w-9 h-9 flex items-center justify-center', active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted');

    const filterButton = (
        <button onClick={() => setFilterOpen(true)}
            className="pressable relative h-10 px-4 rounded-full border border-border bg-card shadow-sm flex items-center gap-1.5 text-sm font-medium hover:border-primary/50">
            <SlidersHorizontal size={17} /> Filter
            {activeFilters.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-[11px] font-semibold flex items-center justify-center">{activeFilters.length}</span>
            )}
        </button>
    );
    // Mark / Quality columns only when some part uses them
    const hasMark = rows.some((r) => r.mark);
    const hasQuality = rows.some((r) => r.quality);

    return (
        <div className="space-y-3">
            <PageHeader title="Stock" subtitle={tab === 'stock' ? `${totalCount} pieces · ${rupeeShort(totalValue)} at cost` : 'Damaged parts'}
                actions={tab === 'stock' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Part</Button>} />
            <div className="flex items-center justify-between gap-2">
                <div className="flex p-1 rounded-xl bg-muted text-sm font-medium flex-shrink-0" role="tablist">
                    {[['stock', 'Stock', {}], ['damaged', 'Damaged', { tab: 'damaged' }]].map(([key, label, p]) => (
                        <button key={key} role="tab" aria-selected={tab === key} onClick={() => setParams(p)}
                            className={cn('px-4 h-8 rounded-lg transition-colors', tab === key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground')}>{label}</button>
                    ))}
                </div>
                {tab === 'stock' && (
                    <div className="hidden lg:flex flex-1 min-w-0 items-center gap-2 mx-2">
                        <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search model, mark, quality" /></div>
                        {filterButton}
                    </div>
                )}
                {tab === 'stock' && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="flex rounded-xl border border-border overflow-hidden bg-card">
                            <button aria-label="List view" onClick={() => setView('list')} className={iconBtn(view === 'list')}><LayoutList size={17} /></button>
                            <button aria-label="Table view" onClick={() => setView('table')} className={iconBtn(view === 'table')}><Table2 size={17} /></button>
                        </div>
                        <button aria-label="Export CSV" title="Export CSV" onClick={exportCsv} disabled={!rows.length}
                            className="pressable w-9 h-9 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-40">
                            <Download size={17} />
                        </button>
                    </div>
                )}
            </div>

            {tab === 'damaged' ? <Damaged /> : (
                <>
                    <StickyTop className="space-y-2 -mb-1 lg:static lg:p-0 lg:m-0 lg:bg-transparent lg:backdrop-blur-none lg:empty:hidden">
                        <div className="flex gap-2 lg:hidden">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search model, mark, quality" /></div>
                            {filterButton}
                        </div>
                        {activeFilters.length > 0 && (
                            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                                {activeFilters.map((f) => (
                                    <button key={f.key} onClick={f.clear} aria-label={`Remove ${f.label}`}
                                        className="pressable flex items-center gap-1 pl-3 pr-2 h-7 rounded-full bg-secondary text-xs font-medium whitespace-nowrap">
                                        {f.label} <X size={13} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </StickyTop>

                    {isLoading ? <Loading /> : rows.length === 0 ? (
                        <Empty icon={Boxes} text={low ? 'No part is below its low-stock limit.' : q || partType || company ? 'No part matches.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'}>
                            {!low && !q && !partType && !company && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add part</Button>}
                        </Empty>
                    ) : view === 'list' ? (
                        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                            {rows.map((row) => (
                                <button key={row.id} onClick={() => setSelected(row)} className="item-in w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-muted/50 active:bg-muted transition-colors">
                                    <span className="min-w-0">
                                        <span className="block text-[15px] font-semibold truncate">
                                            {row.model_name}{row.mark ? ` · ${row.mark}` : ''}
                                        </span>
                                        <span className="block text-xs text-muted-foreground truncate">
                                            {[row.company, partTypeLabel(meta, row.part_type), row.quality, `Avg ${rupee(row.avg_cost)}`, `Value ${rupee(row.total_cost)}`].filter(Boolean).join(' · ')}
                                        </span>
                                    </span>
                                    <span className={cn('min-w-9 h-8 px-2 rounded-full bg-muted flex items-center justify-center text-sm font-semibold tabular-nums flex-shrink-0', countClass(row))}>{row.count}</span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                            <table className="w-full text-sm min-w-[680px]">
                                <thead className="bg-muted/50 text-xs text-muted-foreground">
                                    <tr>
                                        {th('category', 'Category')}{th('company', 'Company')}{th('model', 'Model')}{hasMark && th(null, 'Mark')}{hasQuality && th(null, 'Quality')}
                                        {th('count', 'Count', true)}{th(null, 'Avg cost', true)}{th('value', 'Value', true)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} onClick={() => setSelected(row)} className="item-in border-t border-border hover:bg-muted/50 cursor-pointer">
                                            <td className="p-2.5 whitespace-nowrap">{partTypeLabel(meta, row.part_type)}</td>
                                            <td className="p-2.5 whitespace-nowrap">{row.company || '-'}</td>
                                            <td className="p-2.5 whitespace-nowrap font-medium">{row.model_name}</td>
                                            {hasMark && <td className="p-2.5 whitespace-nowrap">{row.mark || '-'}</td>}
                                            {hasQuality && <td className="p-2.5 whitespace-nowrap">{row.quality || '-'}</td>}
                                            <td className={cn('p-2.5 text-right font-semibold tabular-nums', countClass(row))}>{row.count}</td>
                                            <td className="p-2.5 text-right tabular-nums">{rupee(row.avg_cost)}</td>
                                            <td className="p-2.5 text-right tabular-nums">{rupee(row.total_cost)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-muted/50 font-medium">
                                    <tr className="border-t border-border">
                                        <td className="p-2.5" colSpan={3 + hasMark + hasQuality}>Total</td>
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
            <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader><DialogTitle>Filter stock</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">SHOW</p>
                            <div className="flex gap-1.5">
                                <Chip active={!low} onClick={() => setParams({})}>All parts</Chip>
                                <Chip active={low} onClick={() => setParams({ low: '1' })}>Low stock only</Chip>
                            </div>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">CATEGORY</p>
                            <div className="flex flex-wrap gap-1.5">
                                <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                                {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                            </div>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">COMPANY</p>
                            <SelectField value={company} onChange={setCompany} title="Company"
                                options={[['', 'All companies'], ...(meta?.companies || []).map((c) => [c, c])]} />
                        </div>
                        <div>
                            <p className="text-xs font-medium text-muted-foreground mb-2">SORT BY</p>
                            <div className="flex flex-wrap gap-1.5">
                                {SORT_OPTIONS.map(([value, label]) => (
                                    <Chip key={value} active={sortValue === value} onClick={() => { const [by, dir] = value.split(':'); setSort({ by, desc: dir === 'desc' }); }}>{label}</Chip>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button variant="outline" onClick={clearAll}>Clear all</Button>
                        <Button onClick={() => setFilterOpen(false)}>Show {rows.length} {rows.length === 1 ? 'part' : 'parts'}</Button>
                    </div>
                </DialogContent>
            </Dialog>
            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader><DialogTitle>Add part</DialogTitle></DialogHeader>
                    <NewPartForm withCount onSaved={() => setAdding(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
