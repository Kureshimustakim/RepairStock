import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Boxes, Download, LayoutList, Plus, SlidersHorizontal, Table2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Chip, Empty, FilterPill, Fold, ListBody, ListLoading, PageHeader, SearchBox, Segmented, SelectField, StickyTop, TableLoading } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { NewPartForm } from '@/shared/components/pickers';
import { byModel, modelName } from '@/shared/lib/parts';
import { cn } from '@/shared/lib/utils';
import { isDesktopNow, useIsDesktop } from '@/shared/hooks/useMedia';
import { useStockList } from '@/features/stock/api';
import { rupee, todayISO } from '@/shared/lib/format';
import { saveCsvText } from '@/shared/native/files';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import StockItem from '@/features/stock/StockItem';
import { StockList, StockTable } from '@/features/stock/StockLists';
import Damaged from '@/features/stock/Damaged';
import StockTabs from '@/features/stock/StockTabs';

const VIEW_KEY = 'rs_stock_view';
const SORT_OPTIONS = [
    ['category:asc', 'Category'], ['company:asc', 'Company'], ['model:asc', 'Model'],
    ['count:asc', 'Count (lowest first)'], ['count:desc', 'Count (highest first)'], ['value:desc', 'Value (highest first)'],
];

const filterLabel = 'block text-[13px] font-medium text-ink-2 mb-2';

/** Stock as a List or a Table with cost. Both show a model once, with its marks below. */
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
    const [formStart, setFormStart] = useState({}); // the model the form begins with; {} = empty
    const [turned, setTurned] = useState({}); // models opened or closed with a tap
    const [filterOpen, setFilterOpen] = useState(false);
    const dq = useDebounced(q);
    const query = useStockList({ q: dq, partType, company, low, enabled: tab === 'stock' });
    const data = useMemo(() => query.data || [], [query.data]);

    const setView = (v) => { localStorage.setItem(VIEW_KEY, v); setViewState(v); };
    const order = useMemo(() => Object.fromEntries((meta?.part_types || []).map((p, i) => [p.key, i])), [meta]);
    const groups = useMemo(() => {
        const name = ({ rows: [r] }) => `${modelName(r)} ${r.part_type}`.toLowerCase();
        const keyOf = {
            category: (g) => `${String(order[g.rows[0].part_type] ?? 99).padStart(2, '0')} ${name(g)}`,
            company: name,
            model: (g) => `${g.rows[0].model_name.toLowerCase()} ${name(g)}`,
            count: (g) => g.count,
            value: (g) => g.value,
        }[sort.by];
        return byModel(data).sort((a, b) => {
            const x = keyOf(a);
            const y = keyOf(b);
            const cmp = typeof x === 'number' ? x - y : x.localeCompare(y);
            return sort.desc ? -cmp : cmp;
        });
    }, [data, sort, order]);
    const rows = groups.flatMap((g) => g.rows);

    // The marks are open at once where they are what was asked for: the low ones, and
    // a search that left a few models. A tap turns it round, until the next search.
    const asked = [dq, partType, company, low].join('|');
    const [before, setBefore] = useState(asked);
    if (asked !== before) { setBefore(asked); setTurned({}); }
    const openFirst = low || (!!dq && groups.length <= 5);
    const isOpen = (key) => openFirst !== !!turned[key];
    const toggle = (key) => setTurned((t) => ({ ...t, [key]: !t[key] }));
    const addPart = (start) => { setFormStart(start); setAdding(true); };
    const addMark = (row) => addPart({ company: row.company || '', model: row.model_name, part_type: row.part_type });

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
    const views = { groups, isOpen, onToggle: toggle, onPart: setSelected, onAddMark: addMark, label: (row) => partTypeLabel(meta, row.part_type) };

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
    const pills = (
        <Fold open={activeFilters.length > 0} className={cn('flex gap-1.5 overflow-x-auto', !desktop && 'pt-2')}>
            {activeFilters.map((f) => <FilterPill key={f.key} label={f.label} onClear={f.clear} />)}
        </Fold>
    );

    return (
        <div className="space-y-3 lg:[--head-top:60px]">
            <PageHeader title="Stock" subtitle={tab !== 'stock' ? 'Damaged parts' : query.data ? `${totalCount} ${totalCount === 1 ? 'piece' : 'pieces'} · ${rupee(totalValue)} at cost` : '\u00a0'}
                actions={tab === 'stock' && <Button onClick={() => addPart({})}><Plus aria-hidden="true" /> Part</Button>} />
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
                        loading={view === 'list' ? <ListLoading /> : <TableLoading cols={5} right={3} rows={14} />} empty={(
                        <Empty icon={Boxes} text={low ? 'No part is below its low-stock limit.' : q || partType || company ? 'No part matches.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'}>
                            {!low && !q && !partType && !company && <Button onClick={() => addPart({})}><Plus aria-hidden="true" /> Add part</Button>}
                        </Empty>
                    )}>
                        {view === 'list' ? <StockList {...views} /> : <StockTable {...views} sort={sort} onSort={pickSort} />}
                    </ListBody>
                </>
            )}

            <StockItem row={selected} onClose={() => setSelected(null)} onAddMark={(row) => { setSelected(null); addMark(row); }} />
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
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader><DialogTitle>Add part</DialogTitle></DialogHeader>
                    <NewPartForm withCount start={formStart} onSaved={() => setAdding(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
