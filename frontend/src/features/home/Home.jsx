import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Download, IndianRupee, Smartphone, Wallet } from 'lucide-react';
import { Card, CountUp, Loading } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee, rupeeShort } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { balanceClass } from '@/shared/lib/money';

function CardLink({ to, children }) {
    return (
        <Link to={to} className="text-xs font-semibold text-primary flex items-center gap-0.5">
            {children} <ChevronRight size={14} />
        </Link>
    );
}

export default function Home() {
    const { data: shop } = useShop();
    // One small request for the whole screen.
    const { data, isLoading } = useQuery({ queryKey: ['home'], queryFn: () => get('/reports/home') });
    const { data: backup } = useBackupStatus();
    const makeBackup = useBackup();
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);

    return (
        <div className="space-y-4">
            <div>
                <h1 className="text-2xl font-extrabold tracking-tight">{shop?.shop_name || 'RepairStock'}</h1>
                <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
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
                <div className="grid gap-4 md:grid-cols-2">
                    {/* 1. Money to collect from retailers */}
                    <Card title={<span className="flex items-center gap-2"><IndianRupee size={18} className="text-primary" /> To collect from retailers</span>}
                        action={<CardLink to="/retailers">All</CardLink>}>
                        <p className="text-3xl font-extrabold tabular-nums"><CountUp value={data.to_collect.total} format={rupeeShort} step={100} /></p>
                        <div className="mt-3 space-y-1.5">
                            {data.to_collect.retailers.map((r) => (
                                <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between text-sm hover:underline">
                                    <span className="truncate">{r.name}</span><span className="tabular-nums font-semibold">{rupee(r.balance)}</span>
                                </Link>
                            ))}
                            {data.to_collect.retailers.length === 0 && <p className="text-sm text-muted-foreground">Nothing to collect.</p>}
                        </div>
                    </Card>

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
                    <Card title={<span className="flex items-center gap-2"><Wallet size={18} className="text-green-700" /> Cash and GPay</span>}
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
            )}
        </div>
    );
}
