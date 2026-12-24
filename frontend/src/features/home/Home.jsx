import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Download, IndianRupee, MoreVertical, ReceiptIndianRupee, ShoppingCart, Wrench } from 'lucide-react';
import { CountUp, Loading, LoadError } from '@/shared/components';
import { useOpenMenu } from '@/shared/hooks/useOpenMenu';
import { useHomeSummary } from '@/features/home/api';
import { rupee } from '@/shared/lib/format';
import { BACKUP_REMIND_DAYS, backupText, useBackup, useBackupStatus, useShop } from '@/shared/api/queries';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import { Logo } from '@/features/settings/ShopProfileCard';
import DesktopHome from '@/features/home/DesktopHome';
import { readHomeLayout } from '@/features/home/homeLayout';

// The four things done most often, one tap from Home. Each has its own soft colour.
const QUICK = [
    { label: 'New repair', to: '/repairs/new', Icon: Wrench, tone: 'bg-[#FDE7DC] text-[#B3471C]' },
    { label: 'New sale', to: '/sales/new', Icon: ShoppingCart, tone: 'bg-[#EDE5FD] text-[#6A45C9]' },
    { label: 'Receive', to: '/payments/receive', Icon: IndianRupee, tone: 'bg-[#DFE8FC] text-[#2F57C2]' },
    { label: 'Expense', to: '/expenses/new', Icon: ReceiptIndianRupee, tone: 'bg-[#DFF3D7] text-[#2F7D1E]' },
];

// Phone states with the same colours as the status badges elsewhere
// (blue received, amber in repair, green ready). Outer ring first.
const PHONE_STATES = [
    ['received', 'Received', '#4271E3', '#DFE8FC'],
    ['in_repair', 'In repair', '#B45309', '#FBE9D2'],
    ['ready', 'Ready', '#15803D', '#DDF2D3'],
];

const tile = 'item-in home-tile rounded-3xl';
const WIDE = ['collect', 'quick']; // cards that always take the full row

/** The one colour card: money to collect from retailers, exact. */
function CollectCard({ data, rows }) {
    return (
        <section className="item-in hero-gradient text-primary-foreground rounded-3xl p-[18px]">
            <p className="text-[15px] text-white/90">To collect from retailers</p>
            <p className="mt-1 text-[32px] leading-10 font-bold tabular-nums tracking-[-0.02em]">
                <CountUp value={data.total} format={rupee} step={100} />
            </p>
            <div className="mt-3 space-y-1.5">
                {data.retailers.slice(0, rows).map((r) => (
                    <Link key={r.id} to={`/retailers/${r.id}`} className="flex justify-between items-center gap-3 h-[34px] px-3 text-sm bg-white/15 rounded-full hover:bg-white/25">
                        <span className="truncate">{r.name}</span><span className="tabular-nums font-semibold flex-shrink-0">{rupee(r.balance)}</span>
                    </Link>
                ))}
                {data.retailers.length === 0 && <p className="text-sm text-white/80">Nothing to collect.</p>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/payments/receive" className="pressable h-10 rounded-full bg-white/95 text-[#1E3F99] text-sm font-semibold flex items-center justify-center hover:bg-white">Receive</Link>
                <Link to="/retailers" className="pressable h-10 rounded-full bg-white/20 text-sm font-semibold flex items-center justify-center hover:bg-white/30">All retailers</Link>
            </div>
        </section>
    );
}

function QuickActions() {
    return (
        <nav aria-label="Quick actions" className={cn(tile, 'grid grid-cols-4 px-2 py-3.5')}>
            {QUICK.map(({ label, to, Icon, tone }) => (
                <Link key={to} to={to} className="pressable flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-medium">
                    <span className={cn('w-11 h-11 rounded-full flex items-center justify-center', tone)}><Icon size={20} aria-hidden="true" /></span>
                    {label}
                </Link>
            ))}
        </nav>
    );
}

/** Tile heading: the name, with a small › to show the whole tile opens a page. */
function TileTitle({ children }) {
    return <span className="flex items-center justify-between text-[15px]">{children}<ChevronRight size={16} className="text-muted-foreground" aria-hidden="true" /></span>;
}

/** Low stock: how many parts to buy, and the first three. */
function LowStockTile({ low, className }) {
    return (
        <Link to={low.count ? '/stock?low=1' : '/stock'} className={cn(tile, 'pressable p-4 min-h-[196px] flex flex-col', className)}>
            <TileTitle>Low stock</TileTitle>
            {low.count === 0 ? (
                <>
                    <CheckCircle2 size={34} className="mt-3 text-success" aria-hidden="true" />
                    <span className="mt-2 text-[13px] text-muted-foreground">All parts are above their limit.</span>
                </>
            ) : (
                <>
                    <span className="mt-2 text-[34px] leading-10 font-bold tabular-nums"><CountUp value={low.count} /></span>
                    <span className="text-[13px] text-muted-foreground">{low.count === 1 ? 'part to buy' : 'parts to buy'}</span>
                    <span className="mt-auto pt-2 space-y-1 text-xs">
                        {low.items.slice(0, 3).map((r) => (
                            <span key={r.id} className="flex justify-between gap-2">
                                <span className="truncate">{r.label}</span>
                                <span className={cn('font-bold flex-shrink-0 tabular-nums', r.count <= 0 ? 'text-destructive' : 'text-warning')}>{r.count <= 0 ? 'Out' : `${r.count} left`}</span>
                            </span>
                        ))}
                    </span>
                </>
            )}
        </Link>
    );
}

/** Three rings, one per phone state; each ring fills by its share of the open phones. */
function PhoneRings({ repairs }) {
    const total = PHONE_STATES.reduce((s, [key]) => s + (repairs[key] || 0), 0);
    const label = PHONE_STATES.map(([key, name]) => `${repairs[key] || 0} ${name.toLowerCase()}`).join(', ');
    return (
        <svg width="72" height="72" viewBox="0 0 100 100" role="img" aria-label={label} className="flex-shrink-0">
            <g transform="rotate(-90 50 50)" fill="none" strokeWidth="9" strokeLinecap="round">
                {PHONE_STATES.map(([key, , colour, soft], i) => {
                    const r = 42 - i * 12;
                    const length = 2 * Math.PI * r;
                    const share = total ? (repairs[key] || 0) / total : 0;
                    return (
                        <g key={key}>
                            <circle cx="50" cy="50" r={r} stroke={soft} />
                            {share > 0 && <circle className="ring-fill" cx="50" cy="50" r={r} stroke={colour} strokeDasharray={`${share * length} ${length}`} />}
                        </g>
                    );
                })}
            </g>
        </svg>
    );
}

function PhonesTile({ repairs, className }) {
    return (
        <div className={cn(tile, 'p-4 min-h-[196px] flex flex-col', className)}>
            <Link to="/repairs" className="-m-1 p-1 rounded-xl hover:bg-white/60"><TileTitle>Phones</TileTitle></Link>
            <div className="mt-2 flex items-center gap-2.5">
                <PhoneRings repairs={repairs} />
                <div className="min-w-0 space-y-0.5 text-xs">
                    {PHONE_STATES.map(([key, name, colour]) => (
                        <Link key={key} to={`/repairs?status=${key}`} className="flex items-baseline gap-1 whitespace-nowrap hover:underline">
                            <b className="text-[17px] tabular-nums" style={{ color: colour }}><CountUp value={repairs[key] || 0} /></b>{name}
                        </Link>
                    ))}
                </div>
            </div>
            <Link to="/repairs?status=ready" className="pressable mt-auto h-[34px] rounded-full bg-secondary text-[13px] font-semibold flex items-center justify-center hover:bg-[#DCDDE2]">Deliver ready</Link>
        </div>
    );
}

/** Cash or GPay balance, exact, with a bar for its share of the money in hand. */
function MoneyTile({ label, note, value, share, colour, className }) {
    return (
        <Link to="/money" className={cn(tile, 'pressable p-4 min-h-[142px] flex flex-col', className)}>
            <TileTitle>{label}</TileTitle>
            <span className={cn('mt-2 text-[24px] leading-8 font-bold tabular-nums truncate', value < 0 && 'text-destructive', value === 0 && 'text-muted-foreground')}>
                <CountUp value={value} format={rupee} step={100} />
            </span>
            <span className={cn('text-xs', value < 0 ? 'text-destructive' : 'text-muted-foreground')}>{value < 0 ? 'Below zero' : note}</span>
            <span className="mt-auto pt-3" aria-hidden="true">
                <span className="block h-2 rounded-full bg-[#E6E8EB] overflow-hidden">
                    <span className="bar-fill block h-full rounded-full" style={{ width: `${Math.round(share * 100)}%`, background: colour }} />
                </span>
            </span>
        </Link>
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
    const [layout] = useState(readHomeLayout); // read once when Home opens
    const remindBackup = backup?.has_data && (backup.days === null || backup.days >= BACKUP_REMIND_DAYS);
    const failed = isError && !data;

    if (desktop) {
        if (failed) return <LoadError onRetry={refetch} />;
        return isLoading || !data ? <Loading /> : (
            <DesktopHome data={data} shop={shop} remindBackup={remindBackup} backupLabel={backupText(backup)} onBackup={makeBackup} />
        );
    }

    // Share of the money in hand, for the two small bars (only when both are above zero).
    const cash = Math.max(0, data?.money.cash || 0);
    const gpay = Math.max(0, data?.money.gpay || 0);
    const inHand = cash + gpay;
    const shown = layout.order.filter((id) => !layout.hidden.includes(id));
    // Small tiles sit two to a row; one left without a partner (next to a wide
    // card, or last) takes the full row, so the owner's order never leaves a gap.
    const alone = new Set();
    let waiting = null;
    shown.forEach((id) => {
        if (WIDE.includes(id)) { if (waiting) alone.add(waiting); waiting = null; }
        else waiting = waiting ? null : id;
    });
    if (waiting) alone.add(waiting);
    const span = (id) => (alone.has(id) ? 'col-span-2' : undefined);

    return (
        <div className="space-y-2.5">
            <header className="flex items-center gap-2 min-h-12 pl-1">
                <div className="flex-1 min-w-0">
                    <h1 className="text-2xl font-bold tracking-[-0.01em] leading-tight truncate">{shop?.shop_name || 'Your shop'}</h1>
                    <p className="text-[13px] text-ink-2">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                </div>
                <Link to="/settings" aria-label="Shop details" className="pressable rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Logo src={shop?.logo} name={shop?.shop_name} size="w-9 h-9 text-[13px]" />
                </Link>
                {openMenu && (
                    <button aria-label="Menu" onClick={openMenu} className="pressable w-9 h-9 -mr-1.5 flex items-center justify-center rounded-full hover:bg-white/60">
                        <MoreVertical size={20} aria-hidden="true" />
                    </button>
                )}
            </header>
            {remindBackup && (
                <div role="status" className="fade-in flex items-center gap-2.5 rounded-full bg-warning-soft pl-4 pr-1.5 py-1.5">
                    <Download className="w-4 h-4 text-warning flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 min-w-0 text-sm font-medium text-warning truncate">{backupText(backup)}</p>
                    <button onClick={makeBackup} className="pressable h-9 px-3.5 rounded-full bg-card text-foreground text-[13px] font-semibold flex-shrink-0 hover:bg-muted">Back up</button>
                </div>
            )}
            {failed ? <LoadError onRetry={refetch} /> : isLoading || !data ? <Loading /> : (
                <>
                    {/* The cards in the owner's order (Edit home); the wide ones take the full row. */}
                    <div className="grid grid-cols-2 gap-2.5">
                        {shown.map((id) => {
                            if (id === 'collect') return <div key={id} className="col-span-2"><CollectCard data={data.to_collect} rows={3} /></div>;
                            if (id === 'quick') return <div key={id} className="col-span-2"><QuickActions /></div>;
                            if (id === 'low') return <LowStockTile key={id} low={data.low_stock} className={span(id)} />;
                            if (id === 'phones') return <PhonesTile key={id} repairs={data.repairs} className={span(id)} />;
                            if (id === 'cash') return <MoneyTile key={id} label="Cash" note="in the drawer" value={data.money.cash} share={inHand ? cash / inHand : 0} colour="#3DB82A" className={span(id)} />;
                            return <MoneyTile key={id} label="GPay" note="in the bank" value={data.money.gpay} share={inHand ? gpay / inHand : 0} colour="#18A6C4" className={span(id)} />;
                        })}
                    </div>
                    {shown.length === 0 && <p className="py-6 text-center text-sm text-ink-2">All Home cards are turned off.</p>}
                    <div className="flex justify-center pt-1.5">
                        <Link to="/home/edit" className="pressable h-10 px-5 rounded-full bg-white/70 text-sm font-semibold text-ink-2 flex items-center hover:bg-white">Edit home</Link>
                    </div>
                </>
            )}
        </div>
    );
}
