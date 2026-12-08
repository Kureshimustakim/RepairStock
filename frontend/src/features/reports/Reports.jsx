import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/shared/ui/input';
import { Card, Chip, Empty, Loading, PageHeader } from '@/shared/components';
import { get } from '@/shared/api/client';
import { monthName, rupee, rupeeShort } from '@/shared/lib/format';
import { partTypeLabel, useMeta } from '@/shared/api/queries';

const TABS = [
    ['outstanding', 'Outstanding'], ['stock-value', 'Stock value'], ['loss', 'Loss'], ['expenses', 'Expenses'],
    ['low-stock', 'Low stock'], ['ledgers', 'Ledgers'], ['money', 'Cash and GPay'],
];

function DateRange({ from, to, setFrom, setTo }) {
    return (
        <div className="flex gap-2">
            <label className="flex-1 text-xs text-muted-foreground">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 mt-1" /></label>
            <label className="flex-1 text-xs text-muted-foreground">To<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 mt-1" /></label>
        </div>
    );
}

function Outstanding() {
    const { data, isLoading } = useQuery({ queryKey: ['/reports/outstanding'], queryFn: () => get('/reports/outstanding') });
    if (isLoading || !data) return <Loading />;
    const list = (rows, path) => rows.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : rows.map((r) => (
        <Link key={r.id} to={`${path}/${r.id}`} className="flex justify-between py-2 border-b border-border last:border-0 hover:underline">
            <span className="truncate">{r.name}</span><span className="font-semibold tabular-nums">{rupee(r.balance)}</span>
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
    const { data, isLoading } = useQuery({ queryKey: ['/reports/stock-value'], queryFn: () => get('/reports/stock-value') });
    if (isLoading || !data) return <Loading />;
    return (
        <div className="space-y-3">
            <Card><p className="text-sm text-muted-foreground">Total stock value at cost price</p><p className="text-3xl font-extrabold">{rupeeShort(data.total)}</p><p className="text-sm text-muted-foreground">{rupee(data.total)}</p></Card>
            {data.part_types.length === 0 ? <Empty text="No stock." /> : data.part_types.map((pt) => (
                <Card key={pt.part_type} title={`${pt.label} · ${rupeeShort(pt.value)}`} action={<span className="text-sm text-muted-foreground">{pt.count} pcs</span>}>
                    {pt.marks.map((m) => (
                        <div key={m.mark} className="flex justify-between text-sm py-1.5 border-b border-border last:border-0">
                            <span>{m.mark === '-' ? 'No mark' : m.mark} <span className="text-muted-foreground">· {m.count} pcs</span></span>
                            <span className="font-semibold tabular-nums">{rupee(m.value)}</span>
                        </div>
                    ))}
                </Card>
            ))}
        </div>
    );
}

function Loss() {
    const { data: meta } = useMeta();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const { data, isLoading } = useQuery({ queryKey: ['/reports/loss', from, to], queryFn: () => get('/reports/loss', { date_from: from, date_to: to }) });
    if (isLoading || !data) return <Loading />;
    const months = [...new Set(data.rows.map((r) => r.month))];
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <Card><p className="text-sm text-muted-foreground">Total loss at cost</p><p className="text-2xl font-extrabold">{rupee(data.total_amount)} <span className="text-base font-semibold text-muted-foreground">· {data.total_qty} pcs</span></p>
                {data.waiting.length > 0 && <Link to="/stock?tab=damaged" className="text-sm text-primary font-semibold">{data.waiting.length} waiting for replacement (not a loss yet)</Link>}</Card>
            {months.length === 0 ? <Empty text="No loss in these dates." /> : months.map((m) => (
                <Card key={m} title={monthName(m)}>
                    {data.rows.filter((r) => r.month === m).map((r) => (
                        <div key={`${r.part_type}${r.mark}${r.quality}`} className="flex justify-between text-sm py-1.5 border-b border-border last:border-0">
                            <span>{partTypeLabel(meta, r.part_type)} {r.mark && <b>{r.mark}</b>} {r.quality}</span>
                            <span className="tabular-nums">{r.qty} pcs · <b>{rupee(r.amount)}</b></span>
                        </div>
                    ))}
                </Card>
            ))}
        </div>
    );
}

function Expenses() {
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const { data, isLoading } = useQuery({ queryKey: ['/reports/expenses', from, to], queryFn: () => get('/reports/expenses', { date_from: from, date_to: to }) });
    if (isLoading || !data) return <Loading />;
    return (
        <div className="space-y-3">
            <DateRange from={from} to={to} setFrom={setFrom} setTo={setTo} />
            <Card title={`All categories · ${rupee(data.total)}`}>
                {Object.entries(data.categories).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
                    <div key={c} className="flex justify-between text-sm py-1.5 border-b border-border last:border-0"><span>{c}</span><b className="tabular-nums">{rupee(v)}</b></div>
                ))}
                {data.total === 0 && <p className="text-sm text-muted-foreground">No expenses.</p>}
            </Card>
            {data.months.map((m) => (
                <Card key={m.month} title={`${monthName(m.month)} · ${rupee(m.total)}`}>
                    {Object.entries(m.categories).map(([c, v]) => (
                        <div key={c} className="flex justify-between text-sm py-1"><span className="text-muted-foreground">{c}</span><span className="tabular-nums">{rupee(v)}</span></div>
                    ))}
                </Card>
            ))}
        </div>
    );
}

function LowStock() {
    const { data = [], isLoading } = useQuery({ queryKey: ['/reports/low-stock'], queryFn: () => get('/reports/low-stock') });
    if (isLoading) return <Loading />;
    return data.length === 0 ? <Empty text="No part is below its limit." /> : (
        <Card>
            {data.map((r) => (
                <div key={r.id} className="flex justify-between text-sm py-2 border-b border-border last:border-0">
                    <span className="truncate">{r.label}</span><span className={`font-bold tabular-nums ${r.count === 0 ? 'text-red-700' : 'text-amber-700'}`}>{r.count} / {r.low_limit}</span>
                </div>
            ))}
        </Card>
    );
}

export default function Reports() {
    const navigate = useNavigate();
    const [tab, setTab] = useState('outstanding');
    const pick = (key) => {
        if (key === 'ledgers') navigate('/retailers');
        else if (key === 'money') navigate('/money');
        else setTab(key);
    };
    return (
        <div className="space-y-4">
            <PageHeader title="Reports" />
            <div className="flex gap-1.5 overflow-x-auto pb-1">{TABS.map(([k, label]) => <Chip key={k} active={tab === k} onClick={() => pick(k)}>{label}</Chip>)}</div>
            {tab === 'outstanding' && <Outstanding />}
            {tab === 'stock-value' && <StockValue />}
            {tab === 'loss' && <Loss />}
            {tab === 'expenses' && <Expenses />}
            {tab === 'low-stock' && <LowStock />}
        </div>
    );
}
