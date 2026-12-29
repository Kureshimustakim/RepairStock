import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronRight, Download, IndianRupee, Smartphone, Wallet } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { BrandLine, Card, CardLink, CountUp, Fold, LoadError, MenuButton, StockLevel } from '@/shared/components';
import { useOpenMenu } from '@/shared/hooks/useOpenMenu';
import { useHomeSummary } from '@/features/home/api';
import { STATUS_DOT, rupee } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import DesktopHome from '@/features/home/DesktopHome';
import { ComputerHomeLoading, PhoneHomeLoading } from '@/features/home/HomeLoading';
import TodaySales, { useTodaySales } from '@/features/home/TodaySales';

const PHONE_STATES = [['received', 'Received'], ['in_repair', 'In Repair'], ['ready', 'Ready']];

/** The midnight card: money to collect from retailers, exact. */
function CollectCard({ data, rows }) {
    return (
        <Card hero className="pb-1.5 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-brand"><IndianRupee size={14} aria-hidden="true" /> To collect from retailers</p>
                <Link to="/retailers" className="pressable text-[13px] font-medium flex items-center gap-0.5 bg-primary-soft rounded-full pl-3 pr-2 h-8 -my-1 hover:bg-input active:bg-input">
                    All <ChevronRight size={15} aria-hidden="true" />
                </Link>
            </div>
            <p className="mt-1.5 text-[32px] leading-10 font-bold tabular-nums tracking-[-0.025em]">
                <CountUp value={data.total} format={rupee} step={100} />
            </p>
            <div className="mt-2.5 -mx-4 border-t border-border divide-y divide-border">
                {data.retailers.slice(0, rows).map((r) => (
                    <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between items-center gap-3 px-4 h-11 text-sm transition-colors hover:bg-muted active:bg-muted">
                        <span className="truncate text-ink-2">{r.name}</span><span className="tabular-nums font-semibold flex-shrink-0">{rupee(r.balance)}</span>
                    </Link>
                ))}
                {data.retailers.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">Nothing to collect.</p>}
            </div>
        </Card>
    );
}

/** Low stock: one quiet line when nothing is low, otherwise the parts with Out / Low. */
function LowStockCard({ low }) {
    if (low.count === 0) {
        return (
            <Link to="/stock" className="item-in pressable bg-card border border-border rounded-2xl px-4 min-h-14 flex items-center gap-3 hover:bg-muted active:bg-muted">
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
            <div className="mt-2 -mb-1 divide-y divide-border">
                {low.items.map((r) => (
                    <Link key={r.id} to="/stock?low=1" className="flex justify-between items-center gap-3 h-10 text-sm transition-opacity active:opacity-60">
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
    const salesShown = desktop ? 5 : 3;
    useTodaySales(salesShown);
    const openMenu = useOpenMenu();
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);
    const failed = isError && !data;

    if (desktop) {
        if (failed) return <LoadError onRetry={refetch} />;
        return isLoading || !data ? <ComputerHomeLoading /> : (
            <DesktopHome data={data} shop={shop} salesShown={salesShown} remindBackup={remindBackup} backupLabel={backupText(backup)} onBackup={makeBackup} />
        );
    }

    return (
        <div className="space-y-3">
            <BrandLine>{openMenu && <MenuButton onClick={openMenu} />}</BrandLine>
            <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-[-0.015em] leading-tight truncate">{shop?.shop_name || 'Your shop'}</h1>
                <p className="text-[13px] text-muted-foreground mt-0.5">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            <Fold open={!!remindBackup}>
                <div role="status" className="flex items-center gap-2.5 rounded-2xl border border-warning/25 bg-warning-soft pl-3.5 pr-1.5 py-1.5">
                    <Download className="w-4 h-4 text-warning flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 min-w-0 text-sm font-medium text-warning truncate">{backupText(backup)}</p>
                    <Button className="px-3.5 text-[13px] flex-shrink-0" onClick={makeBackup}>Back up</Button>
                </div>
            </Fold>
            {failed ? <LoadError onRetry={refetch} /> : isLoading || !data ? <PhoneHomeLoading /> : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {/* 1. Money to collect from retailers */}
                    <CollectCard data={data.to_collect} rows={3} />
                    {/* 2. Today's sales (New repair, Receive and Expense are on the + button) */}
                    <TodaySales rows={salesShown} />

                    {/* 3. Low-stock parts */}
                    <LowStockCard low={data.low_stock} />

                    {/* 4. Phones waiting / ready */}
                    <Card title={<span className="flex items-center gap-2"><Smartphone size={18} className="text-brand-ink" aria-hidden="true" /> Phones</span>}
                        action={<CardLink to="/repairs">Repairs</CardLink>}>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            {PHONE_STATES.map(([key, label]) => (
                                <Link key={key} to={`/repairs?status=${key}`} className="pressable rounded-xl bg-muted pt-2.5 pb-2 hover:bg-primary-soft active:bg-primary-soft">
                                    <p className="text-[22px] leading-7 font-semibold tabular-nums"><CountUp value={data.repairs[key]} /></p>
                                    <p className="text-xs text-ink-2 font-medium inline-flex items-center gap-1.5">
                                        <span className={cn('w-1.5 h-1.5 rounded-full', STATUS_DOT[key])} aria-hidden="true" />{label}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </Card>

                    {/* 5. Cash and GPay balance, exact */}
                    <Card title={<span className="flex items-center gap-2"><Wallet size={18} className="text-brand-ink" aria-hidden="true" /> Cash and GPay</span>}
                        action={<CardLink to="/money">Details</CardLink>}>
                        <div className="grid grid-cols-2 gap-2">
                            {[['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => {
                                const v = data.money[key];
                                return (
                                    <div key={key} className="rounded-xl bg-muted px-3 py-2.5 min-w-0">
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
