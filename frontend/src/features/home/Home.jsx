import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Download, IndianRupee, ReceiptIndianRupee, ShoppingCart, Smartphone, Wallet, Wrench } from 'lucide-react';
import { Card, CountUp, Loading } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { balanceClass } from '@/shared/lib/money';
import { useIsDesktop } from '@/shared/lib/useMedia';

// The four things done most often, one tap from Home.
const QUICK = [
    { label: 'New repair', to: '/repairs/new', Icon: Wrench },
    { label: 'New sale', to: '/sales/new', Icon: ShoppingCart },
    { label: 'Receive', to: '/payments/receive', Icon: IndianRupee },
    { label: 'Expense', to: '/expenses/new', Icon: ReceiptIndianRupee },
];

function CardLink({ to, children }) {
    return (
        <Link to={to} className="text-xs font-semibold text-primary flex items-center gap-0.5">
            {children} <ChevronRight size={14} />
        </Link>
    );
}

// The home report lists at most 5 retailers.
const retailersText = (n) => (n === 0 ? 'Nothing due' : n >= 5 ? 'From 5+ retailers' : `From ${n} retailer${n === 1 ? '' : 's'}`);

/** Computer only: four key numbers in a row at the top. */
function KpiRow({ data }) {
    const waiting = data.repairs.received + data.repairs.in_repair;
    const tiles = [
        { label: 'To collect', value: data.to_collect.total, money: true, note: retailersText(data.to_collect.retailers.length), Icon: IndianRupee, to: '/retailers' },
        { label: 'Cash', value: data.money.cash, money: true, note: 'In the drawer', Icon: Wallet, to: '/money' },
        { label: 'GPay', value: data.money.gpay, money: true, note: 'In the account', Icon: Smartphone, to: '/money' },
        { label: 'Phones in shop', value: waiting + data.repairs.ready, note: `${data.repairs.ready} ready to deliver`, Icon: Wrench, to: '/repairs' },
    ];
    return (
        <div className="hidden lg:grid grid-cols-4 gap-4">
            {tiles.map(({ label, value, money, note, Icon, to }) => (
                <Link key={label} to={to} className="item-in lift group bg-card border border-border rounded-2xl p-4 hover:border-primary/40 hover:shadow-md">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
                        <span className="w-9 h-9 rounded-xl bg-secondary text-primary flex items-center justify-center transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon size={18} /></span>
                    </div>
                    <p className={`mt-2 text-3xl font-extrabold tabular-nums tracking-tight ${money ? balanceClass(value) : ''}`}>
                        <CountUp value={value} format={money ? rupeeShort : undefined} step={money ? 100 : undefined} />
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{note}</p>
                </Link>
            ))}
        </div>
    );
}

/** The big gradient card: money to collect from retailers. */
function CollectCard({ data, rows }) {
    return (
        <section className="item-in hero-gradient text-primary-foreground rounded-3xl p-5 shadow-xl md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold opacity-90"><IndianRupee size={16} /> To collect from retailers</p>
                <Link to="/retailers" className="text-xs font-semibold flex items-center gap-0.5 bg-white/15 rounded-full pl-3 pr-2 h-7 hover:bg-white/25">
                    All <ChevronRight size={14} />
                </Link>
            </div>
            <p className="mt-2 text-4xl font-extrabold tabular-nums tracking-tight">
                <CountUp value={data.total} format={rupeeShort} step={100} />
            </p>
            <div className="mt-4 space-y-2">
                {data.retailers.slice(0, rows).map((r) => (
                    <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between items-center text-sm bg-white/10 rounded-xl px-3 py-2 hover:bg-white/20">
                        <span className="truncate">{r.name}</span><span className="tabular-nums font-bold">{rupee(r.balance)}</span>
                    </Link>
                ))}
                {data.retailers.length === 0 && <p className="text-sm opacity-80">Nothing to collect.</p>}
            </div>
        </section>
    );
}

function QuickActions() {
    return (
        <div className="item-in grid grid-cols-4 gap-2 md:col-span-2 lg:hidden">
            {QUICK.map(({ label, to, Icon }) => (
                <Link key={to} to={to} className="pressable flex flex-col items-center gap-1.5 rounded-2xl bg-card border border-border py-3 hover:border-primary/40">
                    <span className="w-11 h-11 rounded-full bg-secondary text-primary flex items-center justify-center"><Icon size={20} /></span>
                    <span className="text-xs font-semibold">{label}</span>
                </Link>
            ))}
        </div>
    );
}

export default function Home() {
    const { data: shop } = useShop();
    // One small request for the whole screen.
    const { data, isLoading } = useQuery({ queryKey: ['home'], queryFn: () => get('/reports/home') });
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const desktop = useIsDesktop();
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);

    return (
        <div className="space-y-4">
            <div>
                <h1 className="text-2xl font-extrabold tracking-tight">{shop?.shop_name || 'RepairStock'}</h1>
                <p className="text-sm text-muted-foreground lg:hidden">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            {remindBackup && (
                <div role="status" className="pop-in flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <Download className="w-5 h-5 text-amber-800 flex-shrink-0" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                        <p className="font-semibold text-amber-900">{backupText(backup)}</p>
                        <p className="text-xs text-amber-800">Save a copy of your data so nothing is lost if the server has a problem.</p>
                    </div>
                    <button onClick={makeBackup} className="pressable h-9 px-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold flex-shrink-0">Back up</button>
                </div>
            )}
            {isLoading || !data ? <Loading /> : (
                <>
                <KpiRow data={data} />
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Money to collect from retailers */}
                    <CollectCard data={data.to_collect} rows={desktop ? 5 : 3} />
                    <QuickActions />

                    {/* 2. Low-stock parts */}
                    <Card title={<span className="flex items-center gap-2"><AlertTriangle size={18} className="text-amber-500" /> Low stock</span>}
                        action={<CardLink to="/stock?low=1">See all</CardLink>}>
                        <p className="text-3xl font-extrabold tabular-nums"><CountUp value={data.low_stock.count} /> <span className="text-base font-semibold text-muted-foreground">parts</span></p>
                        <div className="mt-3 space-y-1.5">
                            {data.low_stock.items.map((r) => (
                                <div key={r.id} className="flex justify-between text-sm">
                                    <span className="truncate">{r.label}</span>
                                    <span className={`tabular-nums font-semibold ${r.count === 0 ? 'text-red-700' : 'text-amber-700'}`}>{r.count} left</span>
                                </div>
                            ))}
                            {data.low_stock.count === 0 && <p className="text-sm text-muted-foreground">All parts are above their limit.</p>}
                        </div>
                    </Card>

                    {/* 3. Phones waiting / ready */}
                    <Card title={<span className="flex items-center gap-2"><Smartphone size={18} className="text-primary" /> Phones</span>}
                        action={<CardLink to="/repairs">Repairs</CardLink>}>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            {[['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready']].map(([key, label]) => (
                                <Link key={key} to={`/repairs?status=${key}`} className="pressable rounded-xl bg-muted py-3 hover:bg-secondary">
                                    <p className="text-2xl font-extrabold tabular-nums"><CountUp value={data.repairs[key]} /></p>
                                    <p className="text-xs text-muted-foreground font-medium">{label}</p>
                                </Link>
                            ))}
                        </div>
                    </Card>

                    {/* 4. Cash and GPay balance */}
                    <Card className="lg:hidden" title={<span className="flex items-center gap-2"><Wallet size={18} className="text-green-700" /> Cash and GPay</span>}
                        action={<CardLink to="/money">Details</CardLink>}>
                        <div className="grid grid-cols-2 gap-2">
                            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => (
                                <div key={key} className="rounded-xl bg-muted p-3">
                                    <p className="text-xs text-muted-foreground font-medium">{label}</p>
                                    <p className={`text-xl font-extrabold tabular-nums ${balanceClass(data.money[key])}`}><CountUp value={data.money[key]} format={rupeeShort} step={100} /></p>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
                </>
            )}
        </div>
    );
}
