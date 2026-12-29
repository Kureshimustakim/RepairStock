import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, FileText, IndianRupee, MessageCircle, Pencil, Phone, Plus, Wallet, Wrench, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge, Card, CountUp, IconCircle, Loading, LoadError, PageHeader, cardAction } from '@/shared/components';
import { LEDGER_KIND, MODE_LABEL, rupee, shortDate } from '@/shared/lib/format';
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
        { key: billKind, Icon: FileText, label: isRetailer ? 'Sales' : 'Purchases', value: bills.count, sub: rupee(Math.abs(bills.amount)) },
        isRetailer && { key: 'repair', Icon: Wrench, label: 'Repairs', value: repairs.count, sub: rupee(Math.abs(repairs.amount)) },
        { key: 'payment', Icon: Wallet, label: 'Payments', value: payments.count, sub: lastPay ? `Last ${shortDate(lastPay.date)} · ${rupee(Math.abs(lastPay.amount))}` : 'None yet' },
    ].filter(Boolean);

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

    return (
        <div className="max-w-3xl space-y-4">
            {/* Retailer: tap the name for the details (edit there); WhatsApp and Call as icons.
                Supplier: the pencil opens the edit form. */}
            <PageHeader back={path}
                title={isRetailer ? (
                    <button type="button" onClick={() => setEditing(true)} aria-label={`${party.name}: show details`}
                        className="max-w-full inline-flex items-center gap-1 rounded-lg text-left transition-opacity hover:opacity-70 active:opacity-60">
                        <span className="truncate">{party.name}</span><ChevronDown size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                ) : party.name}
                subtitle={[party.active === false && 'Inactive', party.owner_name, party.mobile, party.address].filter(Boolean).join(' · ')}
                actions={isRetailer ? (
                    <>
                        <Button variant="outline" size="icon" aria-label="Send account on WhatsApp" title="WhatsApp" onClick={sendStatement} disabled={!party.mobile}><MessageCircle aria-hidden="true" /></Button>
                        {party.mobile && <Button variant="outline" size="icon" aria-label={`Call ${party.mobile}`} title="Call" asChild><a href={`tel:${party.mobile}`}><Phone aria-hidden="true" /></a></Button>}
                    </>
                ) : <Button variant="outline" size="icon" aria-label="Edit" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /></Button>} />

            <Card hero>
                <p className="text-[13px] font-medium text-brand">{isRetailer ? (party.balance >= 0 ? 'Owes you' : 'You owe (advance)') : (party.balance >= 0 ? 'You owe' : 'Advance paid')}</p>
                <p className={cn('text-[32px] leading-10 font-bold tabular-nums tracking-[-0.025em] mt-0.5', party.balance === 0 && 'text-muted-foreground', party.balance < 0 && 'text-success')}>
                    <CountUp value={Math.abs(party.balance)} format={rupee} step={100} />
                </p>
                <div className={cn('grid grid-cols-2 gap-2 mt-4', !isRetailer && party.mobile && 'sm:grid-cols-3')}>
                    <Button onClick={() => navigate(`${isRetailer ? '/payments/receive' : '/payments/pay-supplier'}?party=${party.id}`, { state: { party } })}>
                        <IndianRupee aria-hidden="true" /> {isRetailer ? 'Receive' : 'Pay'}
                    </Button>
                    <Button variant="outline" onClick={() => navigate(`${isRetailer ? '/sales/new' : '/purchases/new'}?party=${party.id}`, { state: { party } })}>
                        <Plus aria-hidden="true" /> {isRetailer ? 'New sale' : 'Purchase'}
                    </Button>
                    {!isRetailer && party.mobile && <Button variant="outline" asChild><a href={`tel:${party.mobile}`}><Phone aria-hidden="true" /> Call</a></Button>}
                </div>
            </Card>

            <div className={cn('hidden lg:grid gap-3', smart.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {smart.map(({ key, Icon, label, value, sub }) => (
                    <button key={key} onClick={() => setOnly(only === key ? '' : key)} aria-pressed={only === key}
                        className={cn('pressable flex items-center gap-3 p-3 rounded-2xl border text-left transition-colors',
                            only === key ? 'bg-brand-soft border-brand' : 'bg-card border-border hover:border-input')}>
                        <IconCircle icon={Icon} size={19} className={cn('w-10 h-10 transition-colors', only === key && 'bg-primary text-primary-foreground')} />
                        <span className="min-w-0">
                            <span className="block text-sm"><b className="text-lg font-semibold tabular-nums mr-1">{value}</b>{label}</span>
                            <span className="block text-[13px] text-muted-foreground truncate tabular-nums">{sub}</span>
                        </span>
                    </button>
                ))}
            </div>

            <Card title={only ? `Ledger · only ${smart.find((x) => x.key === only)?.label.toLowerCase()}` : 'Ledger'}
                action={only && <button onClick={() => setOnly('')} className={cardAction}><X size={14} aria-hidden="true" /> Show all</button>}>
                {shown.length === 0 ? <p className="text-sm text-muted-foreground">No entries yet.</p> : (
                    <div className="divide-y divide-border -my-1">
                        {shown.map((l) => {
                            const opens = OPENS.includes(l.ref_type);
                            const crossed = l.reversed || l.reversal;
                            const text = (
                                <>
                                    <span className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[15px] font-medium">{LEDGER_KIND[l.kind] || l.kind}{l.mode ? ` · ${MODE_LABEL[l.mode]}` : ''}</span>
                                        {l.reversed && <Badge>Cancelled</Badge>}
                                        {opens && <ChevronRight size={15} className="text-muted-foreground" aria-hidden="true" />}
                                    </span>
                                    <span className="block text-[13px] text-muted-foreground truncate">{shortDate(l.date)}{l.note ? ` · ${l.note}` : ''}</span>
                                </>
                            );
                            return (
                                <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                                    {/* Only bills and repairs open something; payments are plain text */}
                                    {opens ? <button className="text-left min-w-0 rounded-lg transition-opacity hover:opacity-70 active:opacity-60" onClick={() => openLine(l)}>{text}</button> : <div className="min-w-0">{text}</div>}
                                    <div className="text-right flex-shrink-0 flex flex-col items-end">
                                        <p className={cn('text-[15px] font-semibold tabular-nums', crossed ? 'text-muted-foreground' : l.amount < 0 ? 'text-success' : 'text-foreground', l.reversed && 'line-through')}>
                                            <span className="text-[13px] font-medium mr-1">{lineWord(l)}</span>{rupee(Math.abs(l.amount))}
                                        </p>
                                        <p className="text-[13px] text-muted-foreground tabular-nums">Balance {rupee(l.balance_after)}</p>
                                        {l.ref_type === 'payment' && l.kind === 'payment' && !l.reversed && (
                                            <button className="pressable h-9 px-2.5 -mr-2.5 rounded-lg text-[13px] text-destructive font-medium inline-flex items-center gap-1 hover:bg-destructive-soft"
                                                aria-label={`Cancel payment ${rupee(Math.abs(l.amount))}`}
                                                onClick={async () => (await askConfirm({ title: 'Cancel this payment?', message: 'A reversing entry will be added to the ledger and to Cash/GPay. The original stays in history.', confirmText: 'Cancel payment' })) && cancelPayment.mutate(l.ref_id)}>
                                                <X size={14} aria-hidden="true" /> Cancel
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
                {ledger.hasNextPage && (
                    <div className="text-center mt-4">
                        <Button variant="outline" loading={ledger.isFetchingNextPage} loadingText="Loading…" onClick={() => ledger.fetchNextPage()}>Load more</Button>
                    </div>
                )}
            </Card>
            <PartyForm open={editing} onOpenChange={setEditing} type={type} party={party} details={isRetailer} />
        </div>
    );
}
