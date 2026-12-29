import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Boxes, CheckCircle2, ChevronRight, PackageX } from 'lucide-react';
import { Bar, Card, CardsLoading, Chip, ChipRow, DateRangeField, Empty, ListBody, PageHeader, StockLevel, cardAction } from '@/shared/components';
import { monthName, rupee } from '@/shared/lib/format';
import { partTypeLabel, useMeta } from '@/shared/api/queries';
import { useExpenseReport, useLossReport, useLowStock, useOutstanding, useStockValue } from '@/features/reports/api';
import { cn } from '@/shared/lib/utils';
import { useIsDesktop } from '@/shared/hooks/useMedia';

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
                    className={cn('item-in pressable text-left rounded-2xl p-4 border', i === litIndex ? 'bg-brand-soft border-brand' : 'bg-card border-border hover:border-input')}>
                    <span className="block text-[13px] font-medium text-ink-2">{label}</span>
                    <span className="block text-[22px] leading-7 font-semibold tabular-nums mt-1">{value ?? '…'}</span>
                </button>
            ))}
        </div>
    );
}

const TABS = [
    ['stock-value', 'Stock value'], ['outstanding', 'Outstanding'], ['loss', 'Loss'], ['expenses', 'Expenses'],
    ['low-stock', 'Low stock'], ['ledgers', 'Ledgers'], ['money', 'Money'],
];
const LINKS = ['ledgers', 'money'];

function DateRange({ from, to, setFrom, setTo }) {
    return (
        <DateRangeField from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Report dates" className="lg:w-72" />
    );
}

/** A report in whatever state it is: loading, not loaded, or the report itself. hero: it has one number on top. */
const Report = ({ query, id, hero, children }) => (
    <ListBody query={query} id={id} count={query.data ? 1 : 0} error="Couldn't load this report."
        loading={<CardsLoading hero={hero} className="md:grid md:grid-cols-2 md:gap-3 md:space-y-0 lg:space-y-0" cards={[['', 5], ['', 5]]} />}>
        {query.data && children(query.data)}
    </ListBody>
);

function Outstanding() {
    const desktop = useIsDesktop();
    const query = useOutstanding();
    const list = (rows, path) => rows.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : rows.map((r) => (
        <Link key={r.id} to={`${path}/${r.id}`} className="block py-2.5 border-b border-border last:border-0 transition-opacity hover:opacity-70 active:opacity-60">
            <span className="flex justify-between gap-3 text-[15px] lg:text-sm"><span className="truncate">{r.name}</span><span className="font-medium tabular-nums">{rupee(r.balance)}</span></span>
            {desktop && <span className="block mt-1.5"><Bar value={r.balance} total={Math.max(...rows.map((x) => x.balance))} /></span>}
        </Link>
    ));
    return (
        <Report query={query}>{(data) => (
        <div className="grid grid-cols-1 gap-3 lg:gap-4 md:grid-cols-2 items-start">
            <Card title={`Retailers owe you · ${rupee(data.retailers_total)}`}>{list(data.retailers, '/retailers')}</Card>
            <Card title={`You owe suppliers · ${rupee(data.suppliers_total)}`}>{list(data.suppliers, '/suppliers')}</Card>
        </div>
        )}</Report>
    );
}

function StockValue() {
    const query = useStockValue();
    return (
        <Report query={query} hero="h-[94px] md:col-span-2 lg:hidden">{(data) => (
        <div className="space-y-3">
            {/* The computer has this figure in the tiles above */}
            <Card hero className="lg:hidden"><p className="text-[13px] font-medium text-brand">Total stock value at cost price</p><p className="text-[32px] leading-10 font-bold tabular-nums tracking-[-0.025em] mt-0.5">{rupee(data.total)}</p></Card>
            {data.part_types.length === 0 ? <Empty icon={Boxes} text="No stock yet." /> : <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start">{data.part_types.map((pt) => (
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
        )}</Report>
    );
}

function Loss() {
    const { data: meta } = useMeta();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const query = useLossReport(from, to);
    const months = [...new Set((query.data?.rows || []).map((r) => r.month))];
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <Report query={query} id={from + to}>{(data) => (
            <div className="space-y-3">
            <Card><p className="text-[13px] font-medium text-ink-2">Total loss at cost</p><p className="text-[26px] leading-8 font-bold tabular-nums tracking-[-0.02em] mt-0.5">{rupee(data.total_amount)} <span className="text-base font-medium tracking-normal text-muted-foreground">· {data.total_qty} pcs</span></p>
                {data.waiting.length > 0 && <Link to="/stock?tab=damaged" className="inline-block mt-1 text-sm text-brand-ink font-medium hover:underline">{data.waiting.length} waiting for replacement (not a loss yet)</Link>}</Card>
            {months.length === 0 ? <Empty icon={PackageX} text={from || to ? 'No loss in these dates.' : 'No loss yet. Damaged parts that nobody replaces are counted here.'} /> : <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start">{months.map((m) => (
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
            )}</Report>
        </div>
    );
}

function Expenses() {
    const desktop = useIsDesktop();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const query = useExpenseReport(from, to);
    const cats = Object.entries(query.data?.categories || {}).sort((a, b) => b[1] - a[1]);
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <Report query={query} id={from + to}>{(data) => (
            <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-3 lg:items-start">
            <Card title={`All categories · ${rupee(data.total)}`}>
                {cats.map(([c, v]) => (
                    <div key={c} className="text-sm py-1.5 border-b border-border last:border-0">
                        <div className="flex justify-between"><span>{c}</span><b className="font-semibold tabular-nums">{rupee(v)}</b></div>
                        {desktop && <span className="block mt-1.5 mb-0.5"><Bar value={v} total={cats[0][1]} /></span>}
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
            )}</Report>
        </div>
    );
}

function LowStock() {
    const query = useLowStock();
    const data = query.data || [];
    return (
        <ListBody query={query} count={data.length} error="Couldn't load this report." empty={<Empty icon={CheckCircle2} text="All parts are above their limit." />}>
        <Card>
            {data.map((r) => (
                <div key={r.id} className="flex justify-between items-center gap-3 py-2 text-sm border-b border-border last:border-0">
                    <span className="min-w-0">
                        <span className="block text-[15px] truncate">{r.label}</span>
                        <span className="block text-[13px] text-muted-foreground tabular-nums">Warn at {r.low_limit}</span>
                    </span>
                    <StockLevel count={r.count} />
                </div>
            ))}
        </Card>
        </ListBody>
    );
}

export default function Reports() {
    const navigate = useNavigate();
    const desktop = useIsDesktop();
    const [tab, setTab] = useState('stock-value');
    const pick = (key) => {
        if (key === 'ledgers') navigate('/retailers');
        else if (key === 'money') navigate('/money');
        else setTab(key);
    };
    return (
        <div className="space-y-3 lg:space-y-4">
            <PageHeader title="Reports" />
            {desktop && <Tiles tab={tab} pick={pick} />}
            {/* Reports on this page are chips; Ledgers and Cash and GPay open other screens, so they look like links */}
            <ChipRow at={tab} label="Reports" className="items-center max-lg:-mx-4 max-lg:px-4">
                {TABS.filter(([k]) => !LINKS.includes(k)).map(([k, label]) => <Chip key={k} active={tab === k} onClick={() => pick(k)}>{label}</Chip>)}
                <span className="w-px h-5 bg-border mx-1 flex-shrink-0" aria-hidden="true" />
                {TABS.filter(([k]) => LINKS.includes(k)).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => pick(k)}
                        className={cn(cardAction, 'm-0 h-8 rounded-full whitespace-nowrap flex-shrink-0')}>
                        {label} <ChevronRight size={15} aria-hidden="true" />
                    </button>
                ))}
            </ChipRow>
            {tab === 'outstanding' && <Outstanding />}
            {tab === 'stock-value' && <StockValue />}
            {tab === 'loss' && <Loss />}
            {tab === 'expenses' && <Expenses />}
            {tab === 'low-stock' && <LowStock />}
        </div>
    );
}
