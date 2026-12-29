import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, FileText, IndianRupee, MessageCircle, Pencil, Phone, Plus, ReceiptText, Wallet, Wrench, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge, Card, CardsLoading, CountUp, Empty, EntrySheet, IconCircle, Line, ListBody, ListLines, LoadError, Loading, PageHeader, TableLines, cardAction } from '@/shared/components';
import { LEDGER_KIND, MODE_LABEL, dateTime, rupee, shortDate } from '@/shared/lib/format';
import { useSeen, useShop } from '@/shared/api/queries';
import { partyPath, usePartyLedger } from '@/features/parties/api';
import { useCancelPayment } from '@/features/money/api';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import PartyForm from '@/features/parties/PartyForm';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

const live = (l) => !l.reversal && !l.reversed;
const OPENS = { sale: 'sales', purchase: 'purchases', repair: 'repairs' }; // where a line comes from
const canCancel = (l) => l.ref_type === 'payment' && l.kind === 'payment' && !l.reversed;
const nameOf = (l) => `${LEDGER_KIND[l.kind] || l.kind}${l.mode ? ` · ${MODE_LABEL[l.mode]}` : ''}`;

/** Words instead of + / −: "Added" puts money on the account, "Paid" is a
 * payment that takes it off, "Removed" is any other line that takes it off. */
function LineAmount({ l, className }) {
    const word = l.amount >= 0 ? 'Added' : l.kind === 'payment' && !l.reversal ? 'Paid' : 'Removed';
    return (
        <span className={cn('font-semibold tabular-nums whitespace-nowrap', !live(l) ? 'text-muted-foreground' : l.amount < 0 ? 'text-success' : 'text-foreground', l.reversed && 'line-through', className)}>
            <span className="text-[13px] font-medium mr-1">{word}</span>{rupee(Math.abs(l.amount))}
        </span>
    );
}

export default function PartyLedger({ type }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const desktop = useIsDesktop();
    const { data: shop } = useShop();
    const [editing, setEditing] = useState(false);
    const [only, setOnly] = useState(''); // computer: show only bills / repairs / payments
    const [opened, setOpened] = useState(null); // the payment whose details are open
    const path = partyPath(type);
    const ledger = usePartyLedger(type, id);
    const cancelPayment = useCancelPayment();
    const seen = useSeen(path, id);
    const isRetailer = type === 'retailer';

    const first = ledger.data?.pages[0];
    // Name and balance are there at once: the list just showed them
    const party = first?.party || (ledger.isError ? null : seen());
    const entriesLoading = desktop ? <TableLines bare cols={5} /> : <ListLines box="-mx-4 -my-1" rowClass="h-[67px]" />;
    if (!party) {
        return (
            <div className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
                <PageHeader title={isRetailer ? 'Retailer' : 'Supplier'} subtitle={'\u00a0'} back={path} />
                {ledger.isError ? <LoadError onRetry={() => ledger.refetch()} text="Couldn't load this ledger." />
                    : <CardsLoading hero="h-[146px] lg:h-[154px]" tiles={desktop && (isRetailer ? 3 : 2)} cards={[['', <><Line className="w-16 mt-1 mb-4" /><div className={desktop ? '-mx-5 -mb-5' : undefined}>{entriesLoading}</div></>]]} />}
            </div>
        );
    }

    const lines = ledger.data?.pages.flatMap((pg) => pg.lines) || [];
    const billKind = isRetailer ? 'sale' : 'purchase';
    // Counts for the whole account come from the server (older servers: from the lines loaded)
    const kinds = first?.summary?.kinds;
    const kindTotal = (kind) => (kinds ? (kinds[kind] || { count: 0, amount: 0 }) : (() => {
        const ls = lines.filter((l) => l.kind === kind && live(l));
        return { count: ls.length, amount: ls.reduce((s, l) => s + l.amount, 0) };
    })());
    const bills = kindTotal(billKind);
    const repairs = kindTotal('repair');
    const payments = kindTotal('payment');
    const lastPay = first?.summary ? first.summary.last_payment : lines.find((l) => l.kind === 'payment' && live(l)); // newest first
    const shown = only ? lines.filter((l) => l.kind === only) : lines;
    // Small count buttons above the ledger (computer): click to show only those lines
    const smart = [
        { key: billKind, Icon: FileText, label: isRetailer ? 'Sales' : 'Purchases', value: bills.count, sub: rupee(Math.abs(bills.amount)) },
        isRetailer && { key: 'repair', Icon: Wrench, label: 'Repairs', value: repairs.count, sub: rupee(Math.abs(repairs.amount)) },
        { key: 'payment', Icon: Wallet, label: 'Payments', value: payments.count, sub: lastPay ? `Last ${rupee(Math.abs(lastPay.amount))} · ${shortDate(lastPay.date)}` : 'None yet' },
    ].filter(Boolean);
    const smartLabel = smart.find((x) => x.key === only)?.label.toLowerCase();

    const askCancel = async (l) => {
        const yes = await askConfirm({ title: 'Cancel this payment?', message: 'A reversing entry will be added to the ledger and to Cash/GPay. The original stays in history.', confirmText: 'Cancel payment' });
        if (!yes) return;
        setOpened(null);
        cancelPayment.mutate(l.ref_id);
    };
    // Bills and repairs open their own page, a payment its details
    const openLine = (l) => {
        if (OPENS[l.ref_type]) navigate(`/${OPENS[l.ref_type]}/${l.ref_id}`);
        else if (l.ref_type === 'payment') {
            setOpened({
                title: nameOf(l), amount: <LineAmount l={l} className="font-bold" />, cancelled: l.reversed,
                rows: [['Date', shortDate(l.date)], ['Saved', dateTime(l.created_at)], ['Balance after', rupee(l.balance_after)], ['Note', l.note]],
                cancel: canCancel(l) && { text: 'Cancel payment', go: () => askCancel(l) },
            });
        }
    };
    const opens = (l) => !!OPENS[l.ref_type] || l.ref_type === 'payment';
    const sendStatement = () => {
        const recent = lines.filter(live).slice(0, 5).reverse();
        openWhatsApp(party.mobile, accountMessage({
            retailerName: party.name, title: 'Account statement', shop,
            entries: recent.map((l) => ({ label: `${shortDate(l.date)} ${l.note || LEDGER_KIND[l.kind]}`, amount: l.amount })),
            outstanding: party.balance,
        }));
    };

    return (
        <div className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
            {/* Retailer: tap the name for the details (edit there); WhatsApp and Call as icons.
                Supplier: Call, and the pencil opens the edit form. */}
            <PageHeader back={path}
                title={isRetailer ? (
                    <button type="button" onClick={() => setEditing(true)} aria-label={`${party.name}: show details`}
                        className="max-w-full inline-flex items-center gap-1 rounded-lg text-left transition-opacity hover:opacity-70 active:opacity-60">
                        <span className="truncate">{party.name}</span><ChevronDown size={18} className="flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                ) : party.name}
                subtitle={[party.active === false && 'Inactive', party.owner_name, party.mobile, party.address].filter(Boolean).join(' · ')}
                actions={(
                    <>
                        {isRetailer && <Button variant="outline" size="icon" aria-label="Send account on WhatsApp" title="WhatsApp" onClick={sendStatement} disabled={!party.mobile || !first}><MessageCircle aria-hidden="true" /></Button>}
                        {party.mobile && <Button variant="outline" size="icon" aria-label={`Call ${party.mobile}`} title="Call" asChild><a href={`tel:${party.mobile}`}><Phone aria-hidden="true" /></a></Button>}
                        {!isRetailer && <Button variant="outline" size="icon" aria-label="Edit" title="Edit" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /></Button>}
                    </>
                )} />

            <Card hero>
                <p className="text-[13px] font-medium text-brand">{isRetailer ? (party.balance >= 0 ? 'Owes you' : 'You owe (advance)') : (party.balance >= 0 ? 'You owe' : 'Advance paid')}</p>
                <p className={cn('text-[32px] leading-10 font-bold tabular-nums tracking-[-0.025em] mt-0.5', party.balance === 0 && 'text-muted-foreground', party.balance < 0 && 'text-success')}>
                    <CountUp value={Math.abs(party.balance)} format={rupee} step={100} />
                </p>
                <div className="grid grid-cols-2 gap-2 mt-4">
                    <Button onClick={() => navigate(`${isRetailer ? '/payments/receive' : '/payments/pay-supplier'}?party=${party.id}`, { state: { party } })}>
                        <IndianRupee aria-hidden="true" /> {isRetailer ? 'Receive' : 'Pay'}
                    </Button>
                    <Button variant="outline" onClick={() => navigate(`${isRetailer ? '/sales/new' : '/purchases/new'}?party=${party.id}`, { state: { party } })}>
                        <Plus aria-hidden="true" /> {isRetailer ? 'New sale' : 'Purchase'}
                    </Button>
                </div>
            </Card>

            <div className={cn('hidden lg:grid gap-3', smart.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {smart.map(({ key, Icon, label, value, sub }) => (
                    <button key={key} onClick={() => setOnly(only === key ? '' : key)} aria-pressed={only === key} disabled={!first}
                        className={cn('pressable flex items-center gap-3 p-3 rounded-2xl border text-left',
                            only === key ? 'bg-brand-soft border-brand' : 'bg-card border-border hover:border-input')}>
                        <IconCircle icon={Icon} size={19} className={cn('w-10 h-10 transition-colors', smart.length === 3 && 'max-xl:hidden', only === key && 'bg-primary text-primary-foreground')} />
                        <span className="min-w-0">
                            <span className="block text-sm"><b className="text-lg font-semibold tabular-nums mr-1">{first ? value : '…'}</b>{label}</span>
                            <span className="block text-[13px] text-muted-foreground truncate tabular-nums">{first ? sub : '\u00a0'}</span>
                        </span>
                    </button>
                ))}
            </div>

            <Card title={only ? `Ledger · only ${smartLabel}` : 'Ledger'}
                action={only && <button type="button" onClick={() => setOnly('')} className={cardAction}><X size={14} aria-hidden="true" /> Show all</button>}>
                <ListBody query={ledger} id={only} count={shown.length} error="Couldn't load this ledger." flush={desktop}
                    loading={<Loading>{entriesLoading}</Loading>} className={desktop && '-mx-5 -mb-5'}
                    empty={only ? <p className="text-sm text-muted-foreground lg:px-5 lg:pb-5">No {smartLabel} here.</p>
                        : <Empty icon={ReceiptText} text={isRetailer ? 'No entries yet. Sales, repairs and payments of this retailer show here.' : 'No entries yet. Purchases and payments of this supplier show here.'} />}>
                    {desktop ? (
                        <div>
                            <table className="data-table in-card">
                                <thead>
                                    <tr><th scope="col">Date</th><th scope="col">Entry</th><th scope="col" className="max-xl:hidden">Note</th><th scope="col" className="text-right">Amount</th><th scope="col" className="text-right">Balance</th></tr>
                                </thead>
                                <tbody>
                                    {shown.map((l) => (
                                        <tr key={l.id} onClick={() => openLine(l)} className={cn('transition-colors', opens(l) && 'cursor-pointer hover:bg-muted')}>
                                            <td className="whitespace-nowrap text-ink-2">{shortDate(l.date)}</td>
                                            <td className="whitespace-nowrap font-medium max-xl:max-w-0 max-xl:w-full max-xl:py-2">
                                                {/* Keyboard: Enter on the name opens the line, like a click on the row */}
                                                {opens(l) ? <button type="button" className="rounded" onClick={(e) => { e.stopPropagation(); openLine(l); }}>{nameOf(l)}</button> : nameOf(l)}
                                                {l.reversed && <Badge className="ml-2 font-semibold">Cancelled</Badge>}
                                                {/* A narrow window has no room for the Note column */}
                                                {l.note && <span className="xl:hidden block text-[13px] leading-[18px] font-normal text-muted-foreground truncate">{l.note}</span>}
                                            </td>
                                            <td className="max-xl:hidden text-muted-foreground max-w-0 w-full truncate">{l.note}</td>
                                            <td className="text-right"><LineAmount l={l} /></td>
                                            <td className="text-right tabular-nums whitespace-nowrap text-ink-2">{rupee(l.balance_after)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="divide-y divide-border -mx-4 -my-1">
                            {shown.map((l) => {
                                const Row = opens(l) ? 'button' : 'div';
                                return (
                                    <Row key={l.id} type={opens(l) ? 'button' : undefined} onClick={opens(l) ? () => openLine(l) : undefined}
                                        className={cn('w-full px-4 py-3 flex items-start justify-between gap-3 text-left', opens(l) && 'transition-colors hover:bg-muted active:bg-muted')}>
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-[15px] font-medium">{nameOf(l)}</span>
                                                {l.reversed && <Badge>Cancelled</Badge>}
                                                {opens(l) && <ChevronRight size={15} className="text-muted-foreground" aria-hidden="true" />}
                                            </span>
                                            <span className="block text-[13px] text-muted-foreground truncate">{shortDate(l.date)}{l.note ? ` · ${l.note}` : ''}</span>
                                        </span>
                                        <span className="text-right flex-shrink-0">
                                            <LineAmount l={l} className="block text-[15px]" />
                                            <span className="block text-[13px] text-muted-foreground tabular-nums">Balance {rupee(l.balance_after)}</span>
                                        </span>
                                    </Row>
                                );
                            })}
                        </div>
                    )}
                </ListBody>
            </Card>
            <EntrySheet entry={opened} onClose={() => setOpened(null)} />
            <PartyForm open={editing} onOpenChange={setEditing} type={type} party={party} details={isRetailer} />
        </div>
    );
}
