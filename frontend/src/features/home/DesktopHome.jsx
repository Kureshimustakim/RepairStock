/** Home on a computer: the midnight card with today's money, the last 7 days as
 * day cards with a ring, then cards for phones, today's sales, money to collect,
 * Cash and GPay and low stock. The phone keeps its own Home (Home.jsx). */
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Download, IndianRupee, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Bar, Card, CountUp, Fold, Ring, SplitBar, StockLevel } from '@/shared/components';
import { STATUS_DOT, rupee, rupeeShort } from '@/shared/lib/format';
import { balanceClass } from '@/shared/lib/money';
import TodaySales from '@/features/home/TodaySales';
import { cn } from '@/shared/lib/utils';

// Kinds of money in: always the same colour, whatever the amounts are
const BREAKDOWN = [
    ['repair', 'Repairs', 'bg-chart-1'],
    ['retailer_payment', 'Payments received', 'bg-chart-2'],
    ['sale', 'Sales', 'bg-chart-3'],
];

const PHONE_STATES = [['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready to deliver']];

/** White card with a title, a small note and an optional + / open button. */
function Panel({ title, note, to, plus, className, children }) {
    return (
        <Card className={cn('flex flex-col', className)}>
            <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-semibold">{title}</h2>
                <span className="flex items-center gap-2">
                    {note && <span className="text-[13px] text-muted-foreground">{note}</span>}
                    {to && (
                        <Link to={to} aria-label={`${plus ? 'New' : 'Open'}: ${typeof title === 'string' ? title : 'Low stock'}`}
                            className="pressable w-8 h-8 rounded-full bg-muted text-ink-2 flex items-center justify-center hover:bg-brand-soft hover:text-brand-ink">
                            {plus ? <Plus size={16} strokeWidth={2.5} /> : <ArrowUpRight size={16} />}
                        </Link>
                    )}
                </span>
            </div>
            {children}
        </Card>
    );
}

function Hero({ data, shop }) {
    const today = new Date(`${data.date}T00:00:00`);
    const total = Object.values(data.today_in).reduce((s, v) => s + v, 0);
    return (
        <Card hero className="lg:p-6 grid grid-cols-[minmax(180px,260px)_minmax(0,1fr)] items-center">
            <div className="min-w-0 pr-6">
                <p className="text-sm text-muted-foreground font-medium truncate">{shop?.shop_name || 'RepairStock'}</p>
                <h1 className="text-[28px] leading-9 font-bold tracking-[-0.02em] mt-0.5">{today.toLocaleDateString('en-IN', { weekday: 'long' })}</h1>
                <p className="text-sm text-muted-foreground mt-0.5">{today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <div className="min-w-0 pl-7 border-l border-border">
                <div className="flex items-end justify-between gap-6">
                    <div className="min-w-0">
                        <p className="text-sm font-medium text-brand">Taken in today</p>
                        <p className={cn('text-[40px] leading-[48px] font-bold tabular-nums tracking-[-0.025em]', total === 0 && 'text-muted-foreground')}>
                            <CountUp value={total} format={rupee} step={100} />
                        </p>
                    </div>
                    <div className="flex gap-8 pb-1.5">
                        {BREAKDOWN.map(([key, label, colour]) => (
                            <div key={key}>
                                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground whitespace-nowrap"><span className={cn('w-2 h-2 rounded-full flex-shrink-0', colour)} aria-hidden="true" />{label}</p>
                                <p className={cn('text-base font-semibold tabular-nums mt-0.5', !data.today_in[key] && 'font-medium text-muted-foreground')}>{rupee(data.today_in[key])}</p>
                            </div>
                        ))}
                    </div>
                </div>
                <SplitBar className="mt-3" parts={BREAKDOWN.map(([key, , colour]) => ({ key, value: data.today_in[key], className: colour }))} />
            </div>
        </Card>
    );
}

/** The ring: this day's money in compared with the best day of the week. */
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
                        className={cn('item-in rounded-2xl py-3 px-3 flex flex-col items-center gap-1 border',
                            on ? 'bg-brand-soft border-brand' : 'bg-card border-border', future && 'opacity-50')}>
                        <span className={cn('text-xs font-medium', on ? 'text-brand-ink' : 'text-muted-foreground')}>{on ? 'Today' : day.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                        <Ring value={d.money_in} max={max}>{day.getDate()}</Ring>
                        {/* Seven small cells: the short ₹ form is allowed here, the exact amount is in the tooltip. */}
                        <span className={cn('text-[13px] font-semibold tabular-nums', !d.money_in && 'font-medium text-muted-foreground')}>{future ? '-' : rupeeShort(d.money_in)}</span>
                        <span className="text-[11px] text-muted-foreground">{future ? ' ' : `${d.received} in · ${d.delivered} out`}</span>
                    </div>
                );
            })}
        </div>
    );
}

export default function DesktopHome({ data, shop, salesShown, remindBackup, backupLabel, onBackup }) {
    const phones = data.repairs.received + data.repairs.in_repair + data.repairs.ready;
    const money = data.money.cash + data.money.gpay;
    const retailers = data.to_collect.retailers.length;
    return (
        <div className="space-y-5">
            <Fold open={!!remindBackup}>
                <div role="status" className="flex items-center gap-3 rounded-2xl border border-warning/25 bg-warning-soft p-2.5 pl-5">
                    <Download className="w-5 h-5 text-warning flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 text-sm text-warning"><b>{backupLabel}</b> Save a copy of your data so nothing is lost.</p>
                    <Button onClick={onBackup}>Back up</Button>
                </div>
            </Fold>
            <Hero data={data} shop={shop} />
            <WeekStrip week={data.week} todayISO={data.date} />

            <div className="grid grid-cols-3 gap-5 items-stretch">
                <div className="flex flex-col gap-5 min-w-0">
                <Panel title="Phones in shop" note={`${phones} open`} to="/repairs/new" plus>
                    <div className="space-y-4">
                        {PHONE_STATES.map(([key, label]) => (
                            <Link key={key} to={`/repairs?status=${key}`} className="block group rounded-lg">
                                <span className="flex justify-between text-sm mb-1.5">
                                    <span className="text-ink-2 group-hover:text-foreground transition-colors">{label}</span>
                                    <b className="tabular-nums font-semibold"><CountUp value={data.repairs[key]} /></b>
                                </span>
                                <Bar value={data.repairs[key]} total={phones} className={STATUS_DOT[key]} />
                            </Link>
                        ))}
                    </div>
                </Panel>
                <TodaySales rows={salesShown} className="flex-1" />
                </div>

                <Panel title="To collect" note={`${retailers >= 5 ? '5+' : retailers} ${retailers === 1 ? 'retailer' : 'retailers'}`} to="/retailers">
                    <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', data.to_collect.total === 0 && 'text-muted-foreground')}>
                        <CountUp value={data.to_collect.total} format={rupee} step={100} />
                    </p>
                    <div className="mt-3 space-y-3">
                        {data.to_collect.retailers.map((r) => (
                            <Link key={r.id} to={`/retailers/${r.id}`} className="block group rounded-lg">
                                <span className="flex justify-between gap-3 text-sm mb-1.5">
                                    <span className="truncate text-ink-2 group-hover:text-foreground transition-colors">{r.name}</span>
                                    <span className="font-medium tabular-nums">{rupee(r.balance)}</span>
                                </span>
                                <Bar value={r.balance} total={data.to_collect.retailers[0]?.balance} />
                            </Link>
                        ))}
                        {retailers === 0 && <p className="text-sm text-muted-foreground">Nothing to collect.</p>}
                    </div>
                    <div className="mt-auto pt-4">
                        <Button variant="outline" className="w-full" asChild><Link to="/payments/receive"><IndianRupee aria-hidden="true" /> Receive payment</Link></Button>
                    </div>
                </Panel>

                <div className="flex flex-col gap-5 min-w-0">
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
