import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, FileText, IndianRupee, Pencil, Phone, ShoppingCart, Truck, Wallet, Wrench, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge, Loading, LoadError, PageHeader } from '@/shared/components';
import { LEDGER_KIND, MODE_LABEL, monthStartISO, rupee, shortDate, todayISO } from '@/shared/lib/format';
import { useShop } from '@/shared/api/queries';
import { partyPath, usePartyLedger } from '@/features/parties/api';
import { useCancelPayment } from '@/features/money/api';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import PartyForm from '@/features/parties/PartyForm';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

const live = (l) => !l.reversal && !l.reversed;
const OPENS = ['sale', 'purchase', 'repair'];

/** Words instead of + / −: "Added" puts money on the account, "Paid" is a
 * payment that takes it off, "Removed" is any other line that takes it off. */
function lineWord(l) {
    if (l.amount >= 0) return 'Added';
    return l.kind === 'payment' && !l.reversal ? 'Paid' : 'Removed';
}

// One soft colour circle per kind of line (the same colours as the Home quick actions).
const KIND_LOOK = {
    sale: [ShoppingCart, 'bg-[#EDE5FD] text-[#6A45C9]'],
    purchase: [Truck, 'bg-[#EDE5FD] text-[#6A45C9]'],
    repair: [Wrench, 'bg-[#FDE7DC] text-[#B3471C]'],
    payment: [IndianRupee, 'bg-[#DFF3D7] text-[#2F7D1E]'],
};
const PLAIN_LOOK = [Wallet, 'bg-muted text-ink-2'];

/** The calendar day of a line, on this phone's clock (yyyy-mm-dd). */
function dayOf(iso) {
    if (!iso) return '';
    if (iso.length === 10) return iso;
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dayLabel(day) {
    const today = todayISO();
    const y = new Date(`${today}T00:00:00`);
    y.setDate(y.getDate() - 1);
    const yesterday = new Date(y.getTime() - y.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    return day === today ? 'Today' : day === yesterday ? 'Yesterday' : shortDate(day);
}

const roundIcon = 'pressable w-9 h-9 flex items-center justify-center rounded-full text-foreground hover:bg-muted';

export default function PartyLedger({ type }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: shop } = useShop();
    const [editing, setEditing] = useState(false);
    const [only, setOnly] = useState(''); // computer: show only bills / repairs / payments
    const path = partyPath(type);
    const ledger = usePartyLedger(type, id);
    const cancelPayment = useCancelPayment();

    if (ledger.isError && !ledger.data) return <LoadError onRetry={() => ledger.refetch()} text="Couldn't load this ledger." />;
    if (ledger.isLoading || !ledger.data) return <Loading />;
    const first = ledger.data.pages[0];
    const party = first.party;
    const lines = ledger.data.pages.flatMap((pg) => pg.lines);
    const isRetailer = type === 'retailer';
    const billKind = isRetailer ? 'sale' : 'purchase';
    // Counts for the whole account come from the server (older servers: from the lines loaded)
    const kinds = first.summary?.kinds;
    const kindTotal = (kind) => (kinds ? (kinds[kind] || { count: 0, amount: 0 }) : (() => {
        const ls = lines.filter((l) => l.kind === kind && live(l));
        return { count: ls.length, amount: ls.reduce((s, l) => s + l.amount, 0) };
    })());
    const bills = kindTotal(billKind);
    const repairs = kindTotal('repair');
    const payments = kindTotal('payment');
    const lastPay = first.summary ? first.summary.last_payment : lines.find((l) => l.kind === 'payment' && live(l)); // newest first
    const shown = only ? lines.filter((l) => l.kind === only) : lines;
    // Small count buttons above the ledger (computer): click to show only those lines
    const smart = [
        { key: billKind, Icon: FileText, label: isRetailer ? 'Parts bills' : 'Purchases', value: bills.count, sub: rupee(Math.abs(bills.amount)) },
        isRetailer && { key: 'repair', Icon: Wrench, label: 'Repairs', value: repairs.count, sub: rupee(Math.abs(repairs.amount)) },
        { key: 'payment', Icon: Wallet, label: 'Payments', value: payments.count, sub: lastPay ? `Last ${shortDate(lastPay.date)} · ${rupee(Math.abs(lastPay.amount))}` : 'None yet' },
    ].filter(Boolean);

    // This month, added and paid. Lines come newest first, a page at a time, so the
    // sums are only shown once every line of this month is loaded.
    const monthStart = monthStartISO();
    const monthLoaded = !ledger.hasNextPage || (lines.length > 0 && dayOf(lines[lines.length - 1].date) < monthStart);
    const thisMonth = lines.filter((l) => live(l) && dayOf(l.date) >= monthStart);
    const addedMonth = thisMonth.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
    const paidMonth = thisMonth.filter((l) => l.amount < 0 && l.kind === 'payment').reduce((s, l) => s - l.amount, 0);

    const openLine = (line) => {
        if (line.ref_type === 'sale') navigate(`/sales/${line.ref_id}`);
        else if (line.ref_type === 'purchase') navigate(`/purchases/${line.ref_id}`);
        else if (line.ref_type === 'repair') navigate(`/repairs/${line.ref_id}`);
    };
    const sendStatement = () => {
        const recent = lines.filter((l) => !l.reversal && !l.reversed).slice(0, 5).reverse();
        openWhatsApp(party.mobile, accountMessage({
            retailerName: party.name, title: 'Account statement', shop,
            entries: recent.map((l) => ({ label: `${shortDate(l.date)} ${l.note || LEDGER_KIND[l.kind]}`, amount: l.amount })),
            outstanding: party.balance,
        }));
    };

    const owedLabel = isRetailer ? (party.balance >= 0 ? 'Owes you' : 'You owe (advance)') : (party.balance >= 0 ? 'You owe' : 'Advance paid');
    const actions = [
        { label: isRetailer ? 'Receive' : 'Pay', onClick: () => navigate(`${isRetailer ? '/payments/receive' : '/payments/pay-supplier'}?party=${party.id}`) },
        isRetailer && { label: 'Send on WhatsApp', onClick: sendStatement, disabled: !party.mobile },
        { label: isRetailer ? 'New sale' : 'New purchase', onClick: () => navigate(`${isRetailer ? '/sales/new' : '/purchases/new'}?party=${party.id}`) },
        isRetailer && { label: 'New repair', onClick: () => navigate('/repairs/new', { state: { retailer: party } }), disabled: party.active === false },
    ].filter(Boolean);

    let lastDay = null;

    return (
        <div className="max-w-3xl space-y-2.5 lg:space-y-4">
            <PageHeader title={party.name} subtitle={[party.active === false && 'Inactive', party.mobile, party.address].filter(Boolean).join(' · ')} back={path}
                actions={(
                    <span className="flex items-center -mr-1.5">
                        {party.mobile && <a href={`tel:${party.mobile}`} aria-label={`Call ${party.name}`} className={roundIcon}><Phone size={19} aria-hidden="true" /></a>}
                        <button type="button" aria-label="Edit" onClick={() => setEditing(true)} className={roundIcon}><Pencil size={18} aria-hidden="true" /></button>
                    </span>
                )} />

            {/* What is owed, this month, and the main actions */}
            <section className="item-in bg-card rounded-3xl px-[18px] py-4">
                <p className="text-[15px] text-ink-2">{owedLabel}</p>
                <p className={cn('mt-0.5 text-[32px] leading-10 font-bold tabular-nums tracking-[-0.02em]',
                    party.balance > 0 ? 'text-destructive' : party.balance < 0 ? 'text-success' : 'text-muted-foreground')}>{rupee(Math.abs(party.balance))}</p>
                {monthLoaded && (
                    <div className="mt-3 grid grid-cols-2 divide-x divide-[#DCDDE1]">
                        <div className="pr-3">
                            <p className="text-xs text-muted-foreground">Added this month</p>
                            <p className="text-[19px] font-bold tabular-nums">{rupee(addedMonth)}</p>
                        </div>
                        <div className="pl-3">
                            <p className="text-xs text-muted-foreground">Paid this month</p>
                            <p className="text-[19px] font-bold tabular-nums">{rupee(paidMonth)}</p>
                        </div>
                    </div>
                )}
                <div className="mt-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {actions.map(({ label, onClick, disabled }) => <Button key={label} className="h-10" onClick={onClick} disabled={disabled}>{label}</Button>)}
                </div>
            </section>

            <div className={cn('hidden lg:grid gap-3', smart.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {smart.map(({ key, Icon, label, value, sub }) => (
                    <button key={key} onClick={() => setOnly(only === key ? '' : key)} aria-pressed={only === key}
                        className={cn('pressable flex items-center gap-3 p-3 rounded-2xl text-left transition-colors', only === key ? 'bg-[#DCDDE2]' : 'bg-card hover:bg-muted')}>
                        <span className={cn('w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0', (KIND_LOOK[key] || PLAIN_LOOK)[1])}><Icon size={19} aria-hidden="true" /></span>
                        <span className="min-w-0">
                            <span className="block text-sm"><b className="text-lg font-semibold tabular-nums mr-1">{value}</b>{label}</span>
                            <span className="block text-[13px] text-muted-foreground truncate tabular-nums">{sub}</span>
                        </span>
                    </button>
                ))}
            </div>

            {/* The account, newest first, under day headings */}
            <section className="item-in bg-card rounded-3xl px-[18px] pt-3.5 pb-2">
                <div className="flex items-center justify-between gap-2 min-h-9">
                    <h2 className="text-base font-semibold">{only ? `Account · only ${smart.find((x) => x.key === only)?.label.toLowerCase()}` : 'Account'}</h2>
                    {only && <button onClick={() => setOnly('')} className="-mr-2 h-9 px-2.5 rounded-full text-[13px] font-medium text-primary inline-flex items-center gap-1 hover:bg-muted"><X size={14} aria-hidden="true" /> Show all</button>}
                </div>
                {shown.length === 0 ? <p className="py-3 text-sm text-muted-foreground">No entries yet.</p> : shown.map((l) => {
                    const opens = OPENS.includes(l.ref_type);
                    const crossed = l.reversed || l.reversal;
                    const [Icon, tone] = crossed ? PLAIN_LOOK : (KIND_LOOK[l.kind] || PLAIN_LOOK);
                    const day = dayOf(l.date);
                    const heading = day !== lastDay ? dayLabel(day) : null;
                    lastDay = day;
                    const text = (
                        <span className="flex items-center gap-3 min-w-0">
                            <span className={cn('w-[34px] h-[34px] rounded-full flex items-center justify-center flex-shrink-0', tone)}>
                                {l.reversal ? <X size={16} aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}
                            </span>
                            <span className="min-w-0">
                                <span className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm font-medium">{LEDGER_KIND[l.kind] || l.kind}{l.mode ? ` · ${MODE_LABEL[l.mode]}` : ''}</span>
                                    {l.reversed && <Badge>Cancelled</Badge>}
                                    {opens && <ChevronRight size={14} className="text-muted-foreground" aria-hidden="true" />}
                                </span>
                                <span className="block text-xs text-muted-foreground truncate tabular-nums">Balance {rupee(l.balance_after)}{l.note ? ` · ${l.note}` : ''}</span>
                            </span>
                        </span>
                    );
                    return (
                        <div key={l.id}>
                            {heading && <p className="pt-3 pb-0.5 text-xs text-muted-foreground">{heading}</p>}
                            <div className="py-2 flex items-center justify-between gap-3">
                                {/* Only bills and repairs open something; payments are plain text */}
                                {opens ? <button className="text-left min-w-0 rounded-xl active:opacity-70" onClick={() => openLine(l)}>{text}</button> : <div className="min-w-0">{text}</div>}
                                <div className="text-right flex-shrink-0 flex flex-col items-end">
                                    <p className={cn('text-sm font-bold tabular-nums', crossed ? 'text-muted-foreground' : l.amount < 0 ? 'text-success' : 'text-foreground', l.reversed && 'line-through')}>
                                        <span className="text-xs font-medium mr-1">{lineWord(l)}</span>{rupee(Math.abs(l.amount))}
                                    </p>
                                    {l.ref_type === 'payment' && l.kind === 'payment' && !l.reversed && (
                                        <button className="pressable h-8 px-2.5 -mr-2.5 rounded-full text-xs text-destructive font-medium inline-flex items-center gap-1 hover:bg-destructive-soft"
                                            aria-label={`Cancel payment ${rupee(Math.abs(l.amount))}`}
                                            onClick={async () => (await askConfirm({ title: 'Cancel this payment?', message: 'A reversing entry will be added to the ledger and to Cash/GPay. The original stays in history.', confirmText: 'Cancel payment' })) && cancelPayment.mutate(l.ref_id)}>
                                            <X size={13} aria-hidden="true" /> Cancel
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
                {ledger.hasNextPage && (
                    <div className="text-center py-3">
                        <Button loading={ledger.isFetchingNextPage} onClick={() => ledger.fetchNextPage()} disabled={ledger.isFetchingNextPage}>Load more</Button>
                    </div>
                )}
            </section>
            <PartyForm open={editing} onOpenChange={setEditing} type={type} party={party} />
        </div>
    );
}
