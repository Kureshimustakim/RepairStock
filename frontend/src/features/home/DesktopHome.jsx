/** Home on a computer: a hero card with today's money, the last 7 days as day
 * cards with a ring, then cards for phones, today's sales, money to collect,
 * Cash and GPay and low stock. The phone keeps its own Home (Home.jsx). */
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Download, Plus } from 'lucide-react';
import { CountUp, StockLevel } from '@/shared/components';
import { STATUS_DOT, rupee, rupeeShort } from '@/shared/lib/format';
import { balanceClass } from '@/shared/lib/money';
import TodaySales from '@/features/home/TodaySales';
import { cn } from '@/shared/lib/utils';

// Kinds of money in, not statuses: black and two greys.
const BREAKDOWN = [
    ['repair', 'Repairs', 'bg-foreground'],
    ['sale', 'Sales', 'bg-muted-foreground'],
    ['retailer_payment', 'Payments received', 'bg-input'],
];

const PHONE_STATES = [['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready to deliver']];

/** White card with a title, a small note and an optional + / open button. */
function Panel({ title, note, to, plus, className, children }) {
    return (
        <section className={cn('item-in bg-card border border-border rounded-2xl p-5 flex flex-col', className)}>
            <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-semibold">{title}</h2>
                <span className="flex items-center gap-2">
                    {note && <span className="text-[13px] text-muted-foreground">{note}</span>}
                    {to && (
                        <Link to={to} aria-label={`${plus ? 'New' : 'Open'}: ${typeof title === 'string' ? title : 'Low stock'}`}
                            className="pressable w-8 h-8 rounded-full bg-muted text-ink-2 flex items-center justify-center hover:bg-primary-soft hover:text-primary">
                            {plus ? <Plus size={16} strokeWidth={2.5} /> : <ArrowUpRight size={16} />}
                        </Link>
                    )}
                </span>
            </div>
            {children}
        </section>
    );
}

/** Thin bar: a share of a whole. */
function Bar({ value, total, className = 'bg-primary' }) {
    const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
    return (
        <span className="block h-1.5 rounded-full bg-muted overflow-hidden">
            <span className={cn('block h-full rounded-full transition-[width] duration-700', className)} style={{ width: `${pct}%` }} />
        </span>
    );
}

/** Small ring around the date: this day's money in compared with the best day of the week. */
function Ring({ value, max, on, children }) {
    const r = 17;
    const c = 2 * Math.PI * r;
    const frac = max > 0 ? value / max : 0;
    return (
        <span className="relative w-11 h-11 flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" className={on ? 'stroke-white/20' : 'stroke-muted'} />
                {frac > 0 && <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" strokeLinecap="round"
                    strokeDasharray={`${Math.max(frac * c, 3)} ${c}`} className={on ? 'stroke-white' : 'stroke-primary'} />}
            </svg>
            <span className="text-sm font-semibold tabular-nums">{children}</span>
        </span>
    );
}

function Hero({ data, shop }) {
    const today = new Date(`${data.date}T00:00:00`);
    const total = Object.values(data.today_in).reduce((s, v) => s + v, 0);
    return (
        <section className="item-in bg-card border border-border rounded-2xl px-7 py-5 grid grid-cols-[1fr_auto_minmax(260px,320px)] gap-10 items-center">
            <div className="min-w-0">
                <p className="text-sm text-muted-foreground font-medium truncate">{shop?.shop_name || 'RepairStock'}</p>
                <h1 className="text-[30px] leading-9 font-bold tracking-[-0.02em] mt-0.5">{today.toLocaleDateString('en-IN', { weekday: 'long' })}</h1>
                <p className="text-sm text-muted-foreground mt-0.5">{today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <div className="text-right">
                <p className="text-[13px] text-muted-foreground font-medium">Taken in today</p>
                <p className={cn('text-4xl leading-[44px] font-bold tabular-nums tracking-[-0.02em] mt-0.5', total === 0 && 'text-muted-foreground')}>
                    <CountUp value={total} format={rupee} step={100} />
                </p>
            </div>
            <div className="space-y-2.5">
                {BREAKDOWN.map(([key, label, dot]) => (
                    <div key={key} className="flex items-center gap-2.5 text-sm">
                        <span className={cn('w-2.5 h-2.5 rounded-full flex-shrink-0', dot)} aria-hidden="true" />
                        <span className="flex-1 text-ink-2">{label}</span>
                        <span className={cn('font-medium tabular-nums', !data.today_in[key] && 'text-muted-foreground')}>{rupee(data.today_in[key])}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function WeekStrip({ week, todayISO }) {
    const max = Math.max(...week.map((d) => d.money_in), 0);
    return (
        <div className="grid grid-cols-7 gap-3">
            {week.map((d) => {
                const on = d.date === todayISO;
                const day = new Date(`${d.date}T00:00:00`);
                const future = d.date > todayISO;
                return (
                    <div key={d.date} title={`${rupee(d.money_in)} in · ${d.received} received · ${d.delivered} delivered`}
                        className={cn('item-in rounded-2xl py-2.5 px-3 flex flex-col items-center gap-1 transition-colors border',
                            on ? 'bg-foreground border-foreground text-white' : 'bg-card border-border', future && 'opacity-50')}>
                        <span className={cn('text-xs font-medium', on ? 'text-white/70' : 'text-muted-foreground')}>{day.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                        <Ring value={d.money_in} max={max} on={on}>{day.getDate()}</Ring>
                        {/* Seven small cells: the short ₹ form is allowed here, the exact amount is in the tooltip. */}
                        <span className="text-xs font-semibold tabular-nums">{future ? '-' : rupeeShort(d.money_in)}</span>
                        <span className={cn('text-[11px]', on ? 'text-white/70' : 'text-muted-foreground')}>{future ? ' ' : `${d.received} in · ${d.delivered} out`}</span>
                    </div>
                );
            })}
        </div>
    );
}

export default function DesktopHome({ data, shop, remindBackup, backupLabel, onBackup }) {
    const phones = data.repairs.received + data.repairs.in_repair + data.repairs.ready;
    const money = data.money.cash + data.money.gpay;
    const retailers = data.to_collect.retailers.length;
    return (
        <div className="space-y-5">
            {remindBackup && (
                <div role="status" className="pop-in flex items-center gap-3 rounded-2xl border border-warning/25 bg-warning-soft p-3 pl-5">
                    <Download className="w-5 h-5 text-warning flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 text-sm text-warning"><b>{backupLabel}</b> Save a copy of your data so nothing is lost.</p>
                    <button onClick={onBackup} className="pressable h-9 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">Back up</button>
                </div>
            )}
            <Hero data={data} shop={shop} />
            <WeekStrip week={data.week} todayISO={data.date} />

            <div className="grid grid-cols-3 gap-5 items-stretch">
                <div className="flex flex-col gap-5">
                <Panel title="Phones in shop" note={`${phones} open`} to="/repairs/new" plus>
                    <div className="space-y-4">
                        {PHONE_STATES.map(([key, label]) => (
                            <Link key={key} to={`/repairs?status=${key}`} className="block group rounded-lg">
                                <span className="flex justify-between text-sm mb-1.5">
                                    <span className="text-ink-2 group-hover:text-foreground">{label}</span>
                                    <b className="tabular-nums font-semibold"><CountUp value={data.repairs[key]} /></b>
                                </span>
                                <Bar value={data.repairs[key]} total={phones} className={STATUS_DOT[key]} />
                            </Link>
                        ))}
                    </div>
                </Panel>
                <TodaySales rows={5} className="flex-1" />
                </div>

                <Panel title="To collect" note={`${retailers >= 5 ? '5+' : retailers} ${retailers === 1 ? 'retailer' : 'retailers'}`} to="/retailers">
                    <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', data.to_collect.total === 0 && 'text-muted-foreground')}>
                        <CountUp value={data.to_collect.total} format={rupee} step={100} />
                    </p>
                    <div className="mt-3 space-y-2.5">
                        {data.to_collect.retailers.map((r) => (
                            <Link key={r.id} to={`/retailers/${r.id}`} className="block group rounded-lg">
                                <span className="flex justify-between gap-3 text-sm mb-1">
                                    <span className="truncate text-ink-2 group-hover:text-foreground">{r.name}</span>
                                    <span className="font-medium tabular-nums">{rupee(r.balance)}</span>
                                </span>
                                <Bar value={r.balance} total={data.to_collect.retailers[0]?.balance} className="bg-foreground" />
                            </Link>
                        ))}
                        {retailers === 0 && <p className="text-sm text-muted-foreground">Nothing to collect.</p>}
                    </div>
                </Panel>

                <div className="flex flex-col gap-5">
                    <Panel title="Cash and GPay" note="In hand now" to="/money">
                        <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', balanceClass(money), money === 0 && 'text-muted-foreground')}>
                            <CountUp value={money} format={rupee} step={100} />
                        </p>
                        <div className="grid grid-cols-2 gap-2 mt-3">
                            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => (
                                <div key={key} className="rounded-xl bg-muted px-3 py-2.5">
                                    <p className="text-xs text-ink-2 font-medium">{label}</p>
                                    <p className={cn('text-base font-semibold tabular-nums', balanceClass(data.money[key]), data.money[key] === 0 && 'text-muted-foreground')}>{rupee(data.money[key])}</p>
                                </div>
                            ))}
                        </div>
                    </Panel>
                    <Panel title={<span className="flex items-center gap-2"><AlertTriangle size={16} className="text-warning" aria-hidden="true" /> Low stock</span>}
                        note={`${data.low_stock.count} ${data.low_stock.count === 1 ? 'part' : 'parts'}`} to="/stock?low=1" className="flex-1">
                        <div className="space-y-1.5">
                            {data.low_stock.items.map((r) => (
                                <div key={r.id} className="flex justify-between items-center gap-3 text-sm min-h-7">
                                    <span className="truncate text-ink-2">{r.label}</span>
                                    <StockLevel count={r.count} />
                                </div>
                            ))}
                            {data.low_stock.count === 0 && <p className="text-sm text-muted-foreground">All parts are above their limit.</p>}
                        </div>
                    </Panel>
                </div>
            </div>
        </div>
    );
}
