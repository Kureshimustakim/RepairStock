import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Boxes, Download, LayoutList, Plus, SlidersHorizontal, Table2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Empty, FilterPill, Fold, ListBody, ListLoading, PageHeader, SearchBox, Segmented, SelectField, StickyTop, StockLevel, TableLoading } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { NewPartForm } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { isDesktopNow, useIsDesktop } from '@/shared/hooks/useMedia';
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
    const desktop = useIsDesktop();
    const [params, setParams] = useSearchParams();
    const tab = params.get('tab') === 'damaged' ? 'damaged' : 'stock';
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
    const query = useStockList({ q: dq, partType, company, low, enabled: tab === 'stock' });
    const data = useMemo(() => query.data || [], [query.data]);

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
            className={right ? 'text-right' : undefined}>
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

    const filterButton = (
        <button onClick={() => setFilterOpen(true)} aria-label={activeFilters.length ? `Filter, ${activeFilters.length} on` : 'Filter'}
            className={cn('pressable h-10 px-4 rounded-full border flex items-center gap-1.5 text-sm font-medium flex-shrink-0',
                activeFilters.length ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-ink-2 hover:bg-muted active:bg-muted')}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filter
            {activeFilters.length > 0 && (
                <span className="min-w-5 h-5 px-1 -mr-1 rounded-full bg-primary-foreground text-primary text-[11px] font-bold flex items-center justify-center tabular-nums">{activeFilters.length}</span>
            )}
        </button>
    );
    // Mark / Quality columns only when some part uses them
    const hasMark = rows.some((r) => r.mark);
    const hasQuality = rows.some((r) => r.quality);

    const pills = (
        <Fold open={activeFilters.length > 0} className={cn('flex gap-1.5 overflow-x-auto', !desktop && 'pt-2')}>
            {activeFilters.map((f) => <FilterPill key={f.key} label={f.label} onClear={f.clear} />)}
        </Fold>
    );

    return (
        <div className="space-y-3 lg:[--head-top:60px]">
            <PageHeader title="Stock" subtitle={tab !== 'stock' ? 'Damaged parts' : query.data ? `${totalCount} ${totalCount === 1 ? 'piece' : 'pieces'} · ${rupee(totalValue)} at cost` : '\u00a0'}
                actions={tab === 'stock' && <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Part</Button>} />
            {desktop ? (
                <StickyTop className="flex items-center gap-3">
                    <StockTabs active={tab} />
                    {tab === 'stock' && (
                        <>
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search model, mark, quality" /></div>
                            {filterButton}
                            <Segmented tabs iconOnly label="List or table" value={view} onChange={setView} options={[['list', 'List view', LayoutList], ['table', 'Table view', Table2]]} />
                            <Button size="icon" variant="outline" aria-label="Export CSV" title="Export CSV" onClick={exportCsv} disabled={!rows.length} className="h-10 w-10 flex-shrink-0"><Download aria-hidden="true" /></Button>
                        </>
                    )}
                </StickyTop>
            ) : <StockTabs active={tab} />}

            {tab === 'damaged' ? <Damaged /> : (
                <>
                    {desktop ? pills : (
                        <StickyTop className="!mt-1">
                            <div className="flex gap-2">
                                <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder="Search parts" /></div>
                                {filterButton}
                            </div>
                            {pills}
                        </StickyTop>
                    )}

                    <ListBody query={query} id={[partType, company, low, sort.by, sort.desc, view].join()} count={rows.length} error="Couldn't load the stock."
                        loading={view === 'list' ? <ListLoading /> : <TableLoading cols={8} right={3} rows={14} />} empty={(
                        <Empty icon={Boxes} text={low ? 'No part is below its low-stock limit.' : q || partType || company ? 'No part matches.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'}>
                            {!low && !q && !partType && !company && <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add part</Button>}
                        </Empty>
                    )}>
                    {view === 'list' ? (
                        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                            {rows.map((row) => (
                                <button key={row.id} onClick={() => setSelected(row)} className="item-in w-full min-h-14 flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-muted active:bg-muted transition-colors">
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
                        <div className="bg-card border border-border rounded-2xl max-lg:overflow-x-auto lg:overflow-clip">
                            <table className="data-table min-w-[680px]">
                                <thead>
                                    <tr>
                                        {th('category', 'Category')}{th('company', 'Company')}{th('model', 'Model')}{hasMark && th(null, 'Mark')}{hasQuality && th(null, 'Quality')}
                                        {th('count', 'Count', true)}{th(null, 'Avg cost', true)}{th('value', 'Value', true)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} onClick={() => setSelected(row)} className="item-in transition-colors hover:bg-muted active:bg-muted cursor-pointer">
                                            <td className="whitespace-nowrap text-ink-2">{partTypeLabel(meta, row.part_type)}</td>
                                            <td className="whitespace-nowrap">{row.company || <span className="text-placeholder">-</span>}</td>
                                            <td className="whitespace-nowrap font-medium">
                                                {/* Keyboard: Enter on the model opens the part, like a click on the row */}
                                                <button className="rounded text-left" onClick={(e) => { e.stopPropagation(); setSelected(row); }}>{row.model_name}</button>
                                            </td>
                                            {hasMark && <td className="whitespace-nowrap">{row.mark || <span className="text-placeholder">-</span>}</td>}
                                            {hasQuality && <td className="whitespace-nowrap">{row.quality || <span className="text-placeholder">-</span>}</td>}
                                            <td className="text-right whitespace-nowrap"><Count row={row} table /></td>
                                            <td className="text-right tabular-nums">{rupee(row.avg_cost)}</td>
                                            <td className="text-right tabular-nums">{rupee(row.total_cost)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colSpan={3 + hasMark + hasQuality}>Total</td>
                                        <td className="text-right tabular-nums">{rows.reduce((s, r) => s + r.count, 0)}</td>
                                        <td />
                                        <td className="text-right tabular-nums">{rupee(rows.reduce((s, r) => s + r.total_cost, 0))}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                    </ListBody>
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
                                <Button size="sm" variant="ghost" className="rounded-full text-[13px]" onClick={exportCsv} disabled={!rows.length}><Download aria-hidden="true" /> Export CSV</Button>
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button variant="outline" className="h-10" onClick={clearAll}>Clear all</Button>
                        <Button className="h-10 tabular-nums" onClick={() => setFilterOpen(false)}>Show {rows.length} {rows.length === 1 ? 'part' : 'parts'}</Button>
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
