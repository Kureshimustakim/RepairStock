import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Card, Chip, DateRangeField, Empty, Loading, PageHeader, StockLevel } from '@/shared/components';
import { monthName, rupee } from '@/shared/lib/format';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import { useExpenseReport, useLossReport, useLowStock, useOutstanding, useStockValue } from '@/features/reports/api';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/hooks/useMedia';

/** Thin bar showing a share of the biggest value (one colour; the amount is written beside it). */
function ShareBar({ value, max }) {
    return (
        <span className="block h-1.5 mt-1 rounded-full bg-muted overflow-hidden" title={rupee(value)}>
            <span className="block h-full rounded-full bg-primary/70" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }} />
        </span>
    );
}

/** Computer: the main totals at the top; click one to open its report. */
function Tiles({ tab, pick }) {
    const { data: out } = useOutstanding();
    const { data: stock } = useStockValue();
    const { data: low } = useLowStock();
    const tiles = [
        ['outstanding', 'Retailers owe you', out && rupee(out.retailers_total)],
        ['outstanding', 'You owe suppliers', out && rupee(out.suppliers_total)],
        ['stock-value', 'Stock value (cost)', stock && rupee(stock.total)],
        ['low-stock', 'Parts below limit', low && String(low.length)],
    ];
    // Two tiles open Outstanding: only the first one lights up, so one tile is lit at a time
    const litIndex = tiles.findIndex(([key]) => key === tab);
    return (
        <div className="grid grid-cols-4 gap-3">
            {tiles.map(([key, label, value], i) => (
                <button key={label} onClick={() => pick(key)} aria-pressed={i === litIndex}
                    className={cn('pressable text-left rounded-2xl p-4 border transition-colors', i === litIndex ? 'bg-primary-soft border-primary/40' : 'bg-card border-border hover:bg-muted/60')}>
                    <span className={cn('block text-[13px] font-medium', i === litIndex ? 'text-primary' : 'text-ink-2')}>{label}</span>
                    <span className="block text-[22px] leading-7 font-semibold tabular-nums mt-1">{value ?? '…'}</span>
                </button>
            ))}
        </div>
    );
}

const TABS = [
    ['outstanding', 'Outstanding'], ['stock-value', 'Stock value'], ['loss', 'Loss'], ['expenses', 'Expenses'],
    ['low-stock', 'Low stock'], ['ledgers', 'Ledgers'], ['money', 'Cash and GPay'],
];
const LINKS = ['ledgers', 'money'];

function DateRange({ from, to, setFrom, setTo }) {
    return (
        <DateRangeField from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Report dates" />
    );
}

function Outstanding() {
    const desktop = useIsDesktop();
    const { data, isLoading } = useOutstanding();
    if (isLoading || !data) return <Loading />;
    const list = (rows, path) => rows.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : rows.map((r) => (
        <Link key={r.id} to={`${path}/${r.id}`} className="block py-2 border-b border-border last:border-0 group">
            <span className="flex justify-between gap-3"><span className="truncate group-hover:underline">{r.name}</span><span className="font-medium tabular-nums">{rupee(r.balance)}</span></span>
            {desktop && <ShareBar value={r.balance} max={Math.max(...rows.map((x) => x.balance))} />}
        </Link>
    ));
    return (
        <div className="grid gap-4 md:grid-cols-2">
            <Card title={`Retailers owe you · ${rupee(data.retailers_total)}`}>{list(data.retailers, '/retailers')}</Card>
            <Card title={`You owe suppliers · ${rupee(data.suppliers_total)}`}>{list(data.suppliers, '/suppliers')}</Card>
        </div>
    );
}

function StockValue() {
    const { data, isLoading } = useStockValue();
    if (isLoading || !data) return <Loading />;
    return (
        <div className="space-y-3">
            <Card><p className="text-[13px] font-medium text-ink-2">Total stock value at cost price</p><p className="text-[30px] leading-9 font-bold tabular-nums tracking-[-0.02em] mt-0.5">{rupee(data.total)}</p></Card>
            {data.part_types.length === 0 ? <Empty text="No stock." /> : <div className="grid gap-3 lg:grid-cols-2 lg:items-start">{data.part_types.map((pt) => (
                <Card key={pt.part_type} title={<span className="tabular-nums">{pt.label} · {rupee(pt.value)}</span>} action={<span className="text-[13px] text-muted-foreground tabular-nums">{pt.count} pcs</span>}>
                    {pt.marks.map((m) => (
                        <div key={m.mark} className="flex justify-between text-sm py-1.5 border-b border-border last:border-0">
                            <span>{m.mark === '-' ? 'No mark' : m.mark} <span className="text-muted-foreground">· {m.count} pcs</span></span>
                            <span className="font-medium tabular-nums">{rupee(m.value)}</span>
                        </div>
                    ))}
                </Card>
            ))}</div>}
        </div>
    );
}

function Loss() {
    const { data: meta } = useMeta();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const { data, isLoading } = useLossReport(from, to);
    if (isLoading || !data) return <Loading />;
    const months = [...new Set(data.rows.map((r) => r.month))];
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <Card><p className="text-sm text-muted-foreground">Total loss at cost</p><p className="text-2xl font-bold">{rupee(data.total_amount)} <span className="text-base font-medium text-muted-foreground">· {data.total_qty} pcs</span></p>
                {data.waiting.length > 0 && <Link to="/stock?tab=damaged" className="text-sm text-primary font-medium">{data.waiting.length} waiting for replacement (not a loss yet)</Link>}</Card>
            {months.length === 0 ? <Empty text="No loss in these dates." /> : <div className="grid gap-3 lg:grid-cols-2 lg:items-start">{months.map((m) => (
                <Card key={m} title={monthName(m)}>
                    {data.rows.filter((r) => r.month === m).map((r) => (
                        <div key={`${r.part_type}${r.mark}${r.quality}`} className="flex justify-between text-sm py-1.5 border-b border-border last:border-0">
                            <span>{partTypeLabel(meta, r.part_type)} {r.mark && <b>{r.mark}</b>} {r.quality}</span>
                            <span className="tabular-nums">{r.qty} pcs · <b>{rupee(r.amount)}</b></span>
                        </div>
                    ))}
                </Card>
            ))}</div>}
        </div>
    );
}

function Expenses() {
    const desktop = useIsDesktop();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const { data, isLoading } = useExpenseReport(from, to);
    if (isLoading || !data) return <Loading />;
    const cats = Object.entries(data.categories).sort((a, b) => b[1] - a[1]);
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 lg:items-start">
            <Card title={`All categories · ${rupee(data.total)}`}>
                {cats.map(([c, v]) => (
                    <div key={c} className="text-sm py-1.5 border-b border-border last:border-0">
                        <div className="flex justify-between"><span>{c}</span><b className="tabular-nums">{rupee(v)}</b></div>
                        {desktop && <ShareBar value={v} max={cats[0][1]} />}
                    </div>
                ))}
                {data.total === 0 && <p className="text-sm text-muted-foreground">No expenses.</p>}
            </Card>
            <div className="space-y-3">
            {data.months.map((m) => (
                <Card key={m.month} title={`${monthName(m.month)} · ${rupee(m.total)}`}>
                    {Object.entries(m.categories).map(([c, v]) => (
                        <div key={c} className="flex justify-between text-sm py-1"><span className="text-muted-foreground">{c}</span><span className="tabular-nums">{rupee(v)}</span></div>
                    ))}
                </Card>
            ))}
            </div>
            </div>
        </div>
    );
}

function LowStock() {
    const { data = [], isLoading } = useLowStock();
    if (isLoading) return <Loading />;
    return data.length === 0 ? <Empty text="No part is below its limit." /> : (
        <Card>
            {data.map((r) => (
                <div key={r.id} className="flex justify-between items-center gap-3 min-h-11 py-1.5 border-b border-border last:border-0">
                    <span className="min-w-0">
                        <span className="block text-[15px] truncate">{r.label}</span>
                        <span className="block text-[13px] text-muted-foreground tabular-nums">Warn at {r.low_limit}</span>
                    </span>
                    <StockLevel count={r.count} />
                </div>
            ))}
        </Card>
    );
}

export default function Reports() {
    const navigate = useNavigate();
    const desktop = useIsDesktop();
    const [tab, setTab] = useState('outstanding');
    const pick = (key) => {
        if (key === 'ledgers') navigate('/retailers');
        else if (key === 'money') navigate('/money');
        else setTab(key);
    };
    return (
        <div className="space-y-4">
            <PageHeader title="Reports" />
            {desktop && <Tiles tab={tab} pick={pick} />}
            {/* Reports on this page are chips; Ledgers and Cash and GPay open other screens, so they look like links */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 items-center">
                {TABS.filter(([k]) => !LINKS.includes(k)).map(([k, label]) => <Chip key={k} active={tab === k} onClick={() => pick(k)}>{label}</Chip>)}
                <span className="w-px h-5 bg-border mx-1 flex-shrink-0" aria-hidden="true" />
                {TABS.filter(([k]) => LINKS.includes(k)).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => pick(k)}
                        className="h-9 lg:h-8 px-2.5 rounded-full text-[13px] font-medium text-primary whitespace-nowrap inline-flex items-center gap-0.5 hover:bg-primary-soft">
                        {label} <ChevronRight size={15} aria-hidden="true" />
                    </button>
                ))}
            </div>
            {tab === 'outstanding' && <Outstanding />}
            {tab === 'stock-value' && <StockValue />}
            {tab === 'loss' && <Loss />}
            {tab === 'expenses' && <Expenses />}
            {tab === 'low-stock' && <LowStock />}
        </div>
    );
}
