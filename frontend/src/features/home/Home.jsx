import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Download, IndianRupee, ReceiptIndianRupee, ShoppingCart, Smartphone, Wallet, Wrench } from 'lucide-react';
import { BrandMark, Card, CountUp, Loading, MenuButton } from '@/shared/components';
import { useOpenMenu } from '@/shared/lib/menu';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { balanceClass } from '@/shared/lib/money';
import { useIsDesktop } from '@/shared/lib/useMedia';
import DesktopHome from '@/features/home/DesktopHome';

// The four things done most often, one tap from Home.
const QUICK = [
    { label: 'New repair', to: '/repairs/new', Icon: Wrench },
    { label: 'New sale', to: '/sales/new', Icon: ShoppingCart },
    { label: 'Receive', to: '/payments/receive', Icon: IndianRupee },
    { label: 'Expense', to: '/expenses/new', Icon: ReceiptIndianRupee },
];

function CardLink({ to, children }) {
    return (
        <Link to={to} className="text-xs font-medium text-primary flex items-center gap-0.5">
            {children} <ChevronRight size={14} />
        </Link>
    );
}

/** The big gradient card: money to collect from retailers. */
function CollectCard({ data, rows }) {
    return (
        <section className="item-in hero-gradient text-primary-foreground rounded-2xl p-4 shadow-lg md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-medium opacity-80"><IndianRupee size={14} /> To collect from retailers</p>
                <Link to="/retailers" className="text-xs font-medium flex items-center gap-0.5 bg-white/15 rounded-full pl-2.5 pr-1.5 h-6 hover:bg-white/25">
                    All <ChevronRight size={14} />
                </Link>
            </div>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
                <CountUp value={data.total} format={rupeeShort} step={100} />
            </p>
            <div className="mt-3 space-y-1">
                {data.retailers.slice(0, rows).map((r) => (
                    <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between items-center text-sm bg-white/10 rounded-lg px-3 py-1.5 hover:bg-white/20">
                        <span className="truncate">{r.name}</span><span className="tabular-nums font-medium">{rupee(r.balance)}</span>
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
                <Link key={to} to={to} className="pressable flex flex-col items-center gap-1 rounded-xl bg-card border border-border py-2 hover:border-primary/40">
                    <span className="w-9 h-9 rounded-full bg-secondary text-primary flex items-center justify-center"><Icon size={18} /></span>
                    <span className="text-[11px] font-medium">{label}</span>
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
    const openMenu = useOpenMenu();
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);

    if (desktop) {
        return isLoading || !data ? <Loading /> : (
            <DesktopHome data={data} shop={shop} remindBackup={remindBackup} backupLabel={backupText(backup)} onBackup={makeBackup} />
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2.5">
                <BrandMark />
                <div className="min-w-0 flex-1">
                    <h1 className="text-lg font-semibold tracking-tight leading-tight truncate">{shop?.shop_name || 'RepairStock'}</h1>
                    <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                </div>
                {openMenu && <MenuButton onClick={openMenu} />}
            </div>
            {remindBackup && (
                <div role="status" className="fade-in flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 pl-3 pr-1.5 py-1.5">
                    <Download className="w-4 h-4 text-amber-800 flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 min-w-0 text-sm font-medium text-amber-900 truncate">{backupText(backup)}</p>
                    <button onClick={makeBackup} className="pressable h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium flex-shrink-0">Back up</button>
                </div>
            )}
            {isLoading || !data ? <Loading /> : (
                <>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Money to collect from retailers */}
                    <CollectCard data={data.to_collect} rows={3} />
                    <QuickActions />

                    {/* 2. Low-stock parts */}
                    <Card title={<span className="flex items-center gap-2"><AlertTriangle size={18} className="text-amber-500" /> Low stock</span>}
                        action={<CardLink to="/stock?low=1">See all</CardLink>}>
                        <p className="text-2xl font-semibold tabular-nums"><CountUp value={data.low_stock.count} /> <span className="text-sm font-normal text-muted-foreground">parts</span></p>
                        <div className="mt-2 space-y-1">
                            {data.low_stock.items.map((r) => (
                                <div key={r.id} className="flex justify-between text-sm">
                                    <span className="truncate">{r.label}</span>
                                    <span className={`tabular-nums font-medium flex-shrink-0 pl-2 ${r.count === 0 ? 'text-red-700' : 'text-amber-700'}`}>{r.count} left</span>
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
                                <Link key={key} to={`/repairs?status=${key}`} className="pressable rounded-xl bg-muted py-2 hover:bg-secondary">
                                    <p className="text-xl font-semibold tabular-nums"><CountUp value={data.repairs[key]} /></p>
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
                                <div key={key} className="rounded-xl bg-muted px-3 py-2">
                                    <p className="text-xs text-muted-foreground font-medium">{label}</p>
                                    <p className={`text-lg font-semibold tabular-nums ${balanceClass(data.money[key])}`}><CountUp value={data.money[key]} format={rupeeShort} step={100} /></p>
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
