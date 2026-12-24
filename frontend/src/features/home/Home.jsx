import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronRight, Download, IndianRupee, ReceiptIndianRupee, ShoppingCart, Smartphone, Wallet, Wrench } from 'lucide-react';
import { BrandLine, Card, CountUp, Loading, LoadError, MenuButton, StockLevel } from '@/shared/components';
import { useOpenMenu } from '@/shared/hooks/useOpenMenu';
import { useHomeSummary } from '@/features/home/api';
import { STATUS_DOT, rupee } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import DesktopHome from '@/features/home/DesktopHome';

// The four things done most often, one tap from Home.
const QUICK = [
    { label: 'New repair', to: '/repairs/new', Icon: Wrench },
    { label: 'New sale', to: '/sales/new', Icon: ShoppingCart },
    { label: 'Receive', to: '/payments/receive', Icon: IndianRupee },
    { label: 'Expense', to: '/expenses/new', Icon: ReceiptIndianRupee },
];

const PHONE_STATES = [['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready']];

function CardLink({ to, children }) {
    return (
        <Link to={to} className="-my-2 -mr-2 h-9 px-2 rounded-lg text-[13px] font-medium text-primary inline-flex items-center gap-0.5 hover:bg-primary-soft">
            {children} <ChevronRight size={15} aria-hidden="true" />
        </Link>
    );
}

/** The one dark card: money to collect from retailers, exact. */
function CollectCard({ data, rows }) {
    return (
        <section className="item-in hero-gradient text-primary-foreground rounded-2xl p-4 md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-white/75"><IndianRupee size={14} aria-hidden="true" /> To collect from retailers</p>
                <Link to="/retailers" className="text-[13px] font-medium flex items-center gap-0.5 bg-white/15 rounded-full pl-3 pr-2 h-9 -my-1 hover:bg-white/25">
                    All <ChevronRight size={15} aria-hidden="true" />
                </Link>
            </div>
            <p className="mt-1.5 text-[30px] leading-9 font-bold tabular-nums tracking-[-0.02em]">
                <CountUp value={data.total} format={rupee} step={100} />
            </p>
            <div className="mt-3 space-y-1.5">
                {data.retailers.slice(0, rows).map((r) => (
                    <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between items-center gap-3 min-h-11 text-[15px] bg-white/10 rounded-xl px-3 hover:bg-white/20">
                        <span className="truncate">{r.name}</span><span className="tabular-nums font-semibold flex-shrink-0">{rupee(r.balance)}</span>
                    </Link>
                ))}
                {data.retailers.length === 0 && <p className="text-sm text-white/75">Nothing to collect.</p>}
            </div>
        </section>
    );
}

function QuickActions() {
    return (
        <div className="item-in grid grid-cols-4 gap-2 md:col-span-2 lg:hidden">
            {QUICK.map(({ label, to, Icon }) => (
                <Link key={to} to={to} className="pressable flex flex-col items-center gap-1.5 rounded-2xl bg-card border border-border pt-3 pb-2.5 hover:border-primary/40">
                    <span className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center"><Icon size={19} aria-hidden="true" /></span>
                    <span className="text-xs font-medium">{label}</span>
                </Link>
            ))}
        </div>
    );
}

/** Low stock: one quiet line when nothing is low, otherwise the parts with Out / Low. */
function LowStockCard({ low }) {
    if (low.count === 0) {
        return (
            <Link to="/stock" className="item-in bg-card border border-border rounded-2xl px-4 min-h-14 flex items-center gap-3 hover:border-primary/40">
                <span className="w-8 h-8 rounded-full bg-success-soft text-success flex items-center justify-center flex-shrink-0"><CheckCircle2 size={16} aria-hidden="true" /></span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold">Low stock</span>
                    <span className="block text-[13px] text-muted-foreground">All parts are above their limit.</span>
                </span>
                <ChevronRight size={18} className="text-muted-foreground flex-shrink-0" aria-hidden="true" />
            </Link>
        );
    }
    return (
        <Card title={<span className="flex items-center gap-2"><AlertTriangle size={18} className="text-warning" aria-hidden="true" /> Low stock</span>}
            action={<CardLink to="/stock?low=1">See all</CardLink>}>
            <p className="text-[22px] leading-7 font-semibold tabular-nums"><CountUp value={low.count} /> <span className="text-sm font-normal text-muted-foreground">{low.count === 1 ? 'part' : 'parts'}</span></p>
            <div className="mt-2 divide-y divide-border">
                {low.items.map((r) => (
                    <Link key={r.id} to="/stock?low=1" className="flex justify-between items-center gap-3 min-h-11 text-[15px] hover:text-primary">
                        <span className="truncate">{r.label}</span>
                        <StockLevel count={r.count} />
                    </Link>
                ))}
            </div>
        </Card>
    );
}

export default function Home() {
    const { data: shop } = useShop();
    // One small request for the whole screen.
    const { data, isLoading, isError, refetch } = useHomeSummary();
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const desktop = useIsDesktop();
    const openMenu = useOpenMenu();
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);
    const failed = isError && !data;

    if (desktop) {
        if (failed) return <LoadError onRetry={refetch} />;
        return isLoading || !data ? <Loading /> : (
            <DesktopHome data={data} shop={shop} remindBackup={remindBackup} backupLabel={backupText(backup)} onBackup={makeBackup} />
        );
    }

    return (
        <div className="space-y-3">
            <BrandLine>{openMenu && <MenuButton onClick={openMenu} />}</BrandLine>
            <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-[-0.01em] leading-tight truncate">{shop?.shop_name || 'Your shop'}</h1>
                <p className="text-[13px] text-muted-foreground mt-0.5">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            {remindBackup && (
                <div role="status" className="fade-in flex items-center gap-2.5 rounded-2xl border border-warning/25 bg-warning-soft pl-3.5 pr-1.5 py-1.5">
                    <Download className="w-4 h-4 text-warning flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 min-w-0 text-sm font-medium text-warning truncate">{backupText(backup)}</p>
                    <button onClick={makeBackup} className="pressable h-9 px-3.5 rounded-xl bg-primary text-primary-foreground text-[13px] font-medium flex-shrink-0">Back up</button>
                </div>
            )}
            {failed ? <LoadError onRetry={refetch} /> : isLoading || !data ? <Loading /> : (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Money to collect from retailers */}
                    <CollectCard data={data.to_collect} rows={3} />
                    <QuickActions />

                    {/* 2. Low-stock parts */}
                    <LowStockCard low={data.low_stock} />

                    {/* 3. Phones waiting / ready */}
                    <Card title={<span className="flex items-center gap-2"><Smartphone size={18} className="text-ink-2" aria-hidden="true" /> Phones</span>}
                        action={<CardLink to="/repairs">Repairs</CardLink>}>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            {PHONE_STATES.map(([key, label]) => (
                                <Link key={key} to={`/repairs?status=${key}`} className="pressable rounded-xl bg-muted pt-2.5 pb-2 hover:bg-secondary/70">
                                    <p className="text-[22px] leading-7 font-semibold tabular-nums"><CountUp value={data.repairs[key]} /></p>
                                    <p className="text-xs text-ink-2 font-medium inline-flex items-center gap-1.5">
                                        <span className={cn('w-1.5 h-1.5 rounded-full', STATUS_DOT[key])} aria-hidden="true" />{label}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </Card>

                    {/* 4. Cash and GPay balance, exact */}
                    <Card className="lg:hidden" title={<span className="flex items-center gap-2"><Wallet size={18} className="text-ink-2" aria-hidden="true" /> Cash and GPay</span>}
                        action={<CardLink to="/money">Details</CardLink>}>
                        <div className="grid grid-cols-2 gap-2">
                            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => {
                                const v = data.money[key];
                                return (
                                    <div key={key} className="rounded-xl bg-muted px-3 py-2.5">
                                        <p className="text-xs text-ink-2 font-medium">{label}</p>
                                        <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', v < 0 && 'text-destructive', v === 0 && 'text-muted-foreground')}>
                                            <CountUp value={v} format={rupee} step={100} />
                                        </p>
                                        {v < 0 && <p className="text-xs text-destructive">Below zero</p>}
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
