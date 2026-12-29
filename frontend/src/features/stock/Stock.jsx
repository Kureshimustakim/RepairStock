import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Boxes, Download, LayoutList, Plus, SlidersHorizontal, Table2, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Empty, Loading, LoadError, PageHeader, SearchBox, SelectField, StickyTop, StockLevel } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { NewPartForm } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { isDesktopNow } from '@/shared/hooks/useMedia';
import { useStockList } from '@/features/stock/api';
import { rupee, todayISO } from '@/shared/lib/format';
import { saveCsvText } from '@/shared/native/files';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import StockItem from '@/features/stock/StockItem';
import Damaged from '@/features/stock/Damaged';
import StockTabs from '@/features/stock/StockTabs';

const VIEW_KEY = 'rs_stock_view';
const SORT_OPTIONS = [
    ['category:asc', 'Category'], ['company:asc', 'Company'], ['model:asc', 'Model'],
    ['count:asc', 'Count (lowest first)'], ['count:desc', 'Count (highest first)'], ['value:desc', 'Value (highest first)'],
];

const isLow = (row) => row.count === 0 || (row.low_limit > 0 && row.count <= row.low_limit);

/** The count of one part: a plain number, or "3 Low" / "0 Out" in words when it needs buying. */
function Count({ row, table }) {
    if (isLow(row)) return <StockLevel count={row.count} />;
    return table
        ? <span className="font-semibold tabular-nums">{row.count}</span>
        : <span className="min-w-9 h-7 px-2.5 rounded-full bg-muted flex items-center justify-center text-sm font-semibold tabular-nums">{row.count}</span>;
}

const filterLabel = 'block text-[13px] font-medium text-ink-2 mb-2';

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
    const { data = [], isLoading, isError, refetch } = useStockList({ q: dq, partType, company, low, enabled: tab === 'stock' });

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
    const SortMark = ({ by }) => (sort.by === by ? (sort.desc ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />) : null);
    const th = (by, label, right = false) => (
        <th scope="col" aria-sort={by && sort.by === by ? (sort.desc ? 'descending' : 'ascending') : undefined}
            className={cn('h-10 px-3 font-medium whitespace-nowrap', right ? 'text-right' : 'text-left')}>
            {by ? <button className={cn('inline-flex items-center gap-1 rounded hover:text-foreground', sort.by === by && 'text-foreground')} onClick={() => pickSort(by)}>{label} <SortMark by={by} /></button> : label}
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
    const iconBtn = (active) => cn('pressable w-9 h-9 flex items-center justify-center', active ? 'bg-primary-soft text-primary' : 'text-ink-2 hover:bg-muted');

    const filterButton = (
        <button onClick={() => setFilterOpen(true)} aria-label={activeFilters.length ? `Filter, ${activeFilters.length} on` : 'Filter'}
            className={cn('pressable h-10 px-4 rounded-full border flex items-center gap-1.5 text-sm font-medium flex-shrink-0',
                activeFilters.length ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border bg-card hover:bg-muted')}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filter
            {activeFilters.length > 0 && (
                <span className="min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-[11px] font-semibold flex items-center justify-center tabular-nums">{activeFilters.length}</span>
            )}
        </button>
    );
    // Mark / Quality columns only when some part uses them
    const hasMark = rows.some((r) => r.mark);
    const hasQuality = rows.some((r) => r.quality);

    return (
        <div className="space-y-3">
            <PageHeader title="Stock" subtitle={tab === 'stock' ? `${totalCount} ${totalCount === 1 ? 'piece' : 'pieces'} · ${rupee(totalValue)} at cost` : 'Damaged parts'}
                actions={tab === 'stock' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Part</Button>} />
            <div className="flex items-center justify-between gap-2">
                <StockTabs active={tab} />
                {tab === 'stock' && (
                    <div className="hidden lg:flex flex-1 min-w-0 items-center gap-2 mx-2">
                        <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search model, mark, quality" /></div>
                        {filterButton}
                    </div>
                )}
                {tab === 'stock' && (
                    <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
                        <div className="flex rounded-xl border border-border overflow-hidden bg-card">
                            <button aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')} className={iconBtn(view === 'list')}><LayoutList size={17} aria-hidden="true" /></button>
                            <button aria-label="Table view" aria-pressed={view === 'table'} onClick={() => setView('table')} className={iconBtn(view === 'table')}><Table2 size={17} aria-hidden="true" /></button>
                        </div>
                        <button aria-label="Export CSV" title="Export CSV" onClick={exportCsv} disabled={!rows.length}
                            className="pressable w-9 h-9 rounded-xl border border-border bg-card flex items-center justify-center text-ink-2 hover:bg-muted disabled:text-placeholder disabled:bg-muted">
                            <Download size={17} aria-hidden="true" />
                        </button>
                    </div>
                )}
            </div>

            {tab === 'damaged' ? <Damaged /> : (
                <>
                    <StickyTop className="space-y-2 -mb-1 lg:static lg:p-0 lg:m-0 lg:bg-transparent lg:backdrop-blur-none lg:empty:hidden">
                        <div className="flex gap-2 lg:hidden">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search parts" /></div>
                            {filterButton}
                        </div>
                        {activeFilters.length > 0 && (
                            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                                {activeFilters.map((f) => (
                                    <button key={f.key} onClick={f.clear} aria-label={`Remove ${f.label}`}
                                        className="pressable flex items-center gap-1 pl-3 pr-2 h-8 rounded-full bg-primary-soft text-primary text-[13px] font-medium whitespace-nowrap hover:bg-primary/15">
                                        {f.label} <X size={14} aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </StickyTop>

                    {isError && !data.length ? <LoadError onRetry={refetch} text="Couldn't load the stock." /> : isLoading ? <Loading /> : rows.length === 0 ? (
                        <Empty icon={Boxes} text={low ? 'No part is below its low-stock limit.' : q || partType || company ? 'No part matches.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'}>
                            {!low && !q && !partType && !company && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add part</Button>}
                        </Empty>
                    ) : view === 'list' ? (
                        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                            {rows.map((row) => (
                                <button key={row.id} onClick={() => setSelected(row)} className="item-in w-full min-h-14 flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-muted/60 active:bg-muted transition-colors">
                                    <span className="min-w-0">
                                        {/* "Realme 9 · Display": what the part fits, then what it is */}
                                        <span className="block text-[15px] font-semibold truncate">
                                            {[row.company, row.model_name].filter(Boolean).join(' ')}
                                            <span className="font-normal text-ink-2"> · {partTypeLabel(meta, row.part_type)}</span>
                                        </span>
                                        {(row.mark || row.quality) && (
                                            <span className="block text-[13px] text-muted-foreground truncate">{[row.mark, row.quality].filter(Boolean).join(' · ')}</span>
                                        )}
                                    </span>
                                    <span className="flex-shrink-0"><Count row={row} /></span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                            <table className="w-full text-sm min-w-[680px]">
                                <thead className="bg-muted text-[13px] text-ink-2">
                                    <tr>
                                        {th('category', 'Category')}{th('company', 'Company')}{th('model', 'Model')}{hasMark && th(null, 'Mark')}{hasQuality && th(null, 'Quality')}
                                        {th('count', 'Count', true)}{th(null, 'Avg cost', true)}{th('value', 'Value', true)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} onClick={() => setSelected(row)} className="item-in h-11 border-t border-border hover:bg-muted/60 cursor-pointer">
                                            <td className="px-3 whitespace-nowrap text-ink-2">{partTypeLabel(meta, row.part_type)}</td>
                                            <td className="px-3 whitespace-nowrap">{row.company || <span className="text-placeholder">-</span>}</td>
                                            <td className="px-3 whitespace-nowrap font-medium">
                                                {/* Keyboard: Enter on the model opens the part, like a click on the row */}
                                                <button className="rounded hover:text-primary text-left" onClick={(e) => { e.stopPropagation(); setSelected(row); }}>{row.model_name}</button>
                                            </td>
                                            {hasMark && <td className="px-3 whitespace-nowrap">{row.mark || <span className="text-placeholder">-</span>}</td>}
                                            {hasQuality && <td className="px-3 whitespace-nowrap">{row.quality || <span className="text-placeholder">-</span>}</td>}
                                            <td className="px-3 text-right whitespace-nowrap"><Count row={row} table /></td>
                                            <td className="px-3 text-right tabular-nums">{rupee(row.avg_cost)}</td>
                                            <td className="px-3 text-right tabular-nums">{rupee(row.total_cost)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-muted font-semibold">
                                    <tr className="h-11 border-t border-border">
                                        <td className="px-3" colSpan={3 + hasMark + hasQuality}>Total</td>
                                        <td className="px-3 text-right tabular-nums">{rows.reduce((s, r) => s + r.count, 0)}</td>
                                        <td className="px-3" />
                                        <td className="px-3 text-right tabular-nums">{rupee(rows.reduce((s, r) => s + r.total_cost, 0))}</td>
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
                            <p className={filterLabel}>Show</p>
                            <div className="flex gap-1.5">
                                <Chip active={!low} onClick={() => setParams({})}>All parts</Chip>
                                <Chip active={low} onClick={() => setParams({ low: '1' })}>Low stock only</Chip>
                            </div>
                        </div>
                        <div>
                            <p className={filterLabel}>Category</p>
                            <div className="flex flex-wrap gap-1.5">
                                <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                                {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                            </div>
                        </div>
                        <div>
                            <p className={filterLabel}>Company</p>
                            <SelectField value={company} onChange={setCompany} title="Company"
                                options={[['', 'All companies'], ...(meta?.companies || []).map((c) => [c, c])]} />
                        </div>
                        <div>
                            <p className={filterLabel}>Sort by</p>
                            <div className="flex flex-wrap gap-1.5">
                                {SORT_OPTIONS.map(([value, label]) => (
                                    <Chip key={value} active={sortValue === value} onClick={() => { const [by, dir] = value.split(':'); setSort({ by, desc: dir === 'desc' }); }}>{label}</Chip>
                                ))}
                            </div>
                        </div>
                        {/* Phone only: the computer has these in the bar */}
                        <div className="lg:hidden">
                            <p className={filterLabel}>View</p>
                            <div className="flex flex-wrap gap-1.5">
                                <Chip active={view === 'list'} onClick={() => setView('list')}>List</Chip>
                                <Chip active={view === 'table'} onClick={() => setView('table')}>Table with cost</Chip>
                                <button onClick={exportCsv} disabled={!rows.length}
                                    className="pressable h-8 px-3 rounded-full border border-border bg-card text-[13px] font-medium flex items-center gap-1.5 hover:bg-muted disabled:text-placeholder">
                                    <Download size={14} aria-hidden="true" /> Export CSV
                                </button>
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
