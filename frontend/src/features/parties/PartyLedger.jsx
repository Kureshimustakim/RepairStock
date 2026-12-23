import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FileText, IndianRupee, MessageCircle, Pencil, Phone, Plus, Wallet, Wrench, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, Loading, PageHeader } from '@/shared/components';
import { get, post } from '@/shared/api/client';
import { LEDGER_KIND, MODE_LABEL, rupee, shortDate } from '@/shared/lib/format';
import { useSave, useShop } from '@/shared/api/queries';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import PartyForm from '@/features/parties/PartyForm';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

const live = (l) => !l.reversal && !l.reversed;
const PAGE = 100;

export default function PartyLedger({ type }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: shop } = useShop();
    const [editing, setEditing] = useState(false);
    const [only, setOnly] = useState(''); // computer: show only bills / repairs / payments
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const ledger = useInfiniteQuery({
        queryKey: [path, id, 'ledger'],
        queryFn: ({ pageParam = 0 }) => get(`${path}/${id}/ledger`, { skip: pageParam, limit: PAGE }),
        getNextPageParam: (last, all) => (last.lines.length === PAGE ? all.length * PAGE : undefined),
        initialPageParam: 0,
    });
    const cancelPayment = useSave((paymentId) => post(`/payments/${paymentId}/cancel`), { success: 'Payment cancelled' });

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
            <PageHeader title={party.name} subtitle={[party.active === false && 'Inactive', party.mobile, party.address].filter(Boolean).join(' · ')} back={path}
                actions={<Button variant="outline" size="icon" aria-label="Edit" onClick={() => setEditing(true)}><Pencil className="w-4 h-4" /></Button>} />

            <Card>
                <p className="text-sm text-muted-foreground">{isRetailer ? (party.balance >= 0 ? 'Owes you' : 'You owe (advance)') : (party.balance >= 0 ? 'You owe' : 'Advance paid')}</p>
                <p className="text-3xl font-bold tabular-nums">{rupee(Math.abs(party.balance))}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                    <Button onClick={() => navigate(`${isRetailer ? '/payments/receive' : '/payments/pay-supplier'}?party=${party.id}`)}>
                        <IndianRupee className="w-4 h-4 mr-1" /> {isRetailer ? 'Receive' : 'Pay'}
                    </Button>
                    <Button variant="outline" onClick={() => navigate(`${isRetailer ? '/sales/new' : '/purchases/new'}?party=${party.id}`)}>
                        <Plus className="w-4 h-4 mr-1" /> {isRetailer ? 'New sale' : 'Purchase'}
                    </Button>
                    {isRetailer && <Button variant="outline" onClick={sendStatement} disabled={!party.mobile}><MessageCircle className="w-4 h-4 mr-1" /> WhatsApp</Button>}
                    {party.mobile && <Button variant="outline" asChild><a href={`tel:${party.mobile}`}><Phone className="w-4 h-4 mr-1" /> Call</a></Button>}
                </div>
            </Card>

            <div className={cn('hidden lg:grid gap-3', smart.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {smart.map(({ key, Icon, label, value, sub }) => (
                    <button key={key} onClick={() => setOnly(only === key ? '' : key)} aria-pressed={only === key}
                        className={cn('pressable flex items-center gap-3 p-3 rounded-2xl border text-left transition-colors',
                            only === key ? 'bg-secondary border-primary/50 shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'bg-card border-border hover:border-primary/40')}>
                        <span className="w-10 h-10 rounded-xl bg-secondary text-primary flex items-center justify-center flex-shrink-0"><Icon size={19} /></span>
                        <span className="min-w-0">
                            <span className="block text-sm"><b className="text-lg tabular-nums mr-1">{value}</b>{label}</span>
                            <span className="block text-xs text-muted-foreground truncate">{sub}</span>
                        </span>
                    </button>
                ))}
            </div>

            <Card title={only ? `Ledger · only ${smart.find((x) => x.key === only)?.label.toLowerCase()}` : 'Ledger'}
                action={only && <button onClick={() => setOnly('')} className="text-xs font-medium text-primary inline-flex items-center gap-0.5"><X size={12} /> Show all</button>}>
                {shown.length === 0 ? <p className="text-sm text-muted-foreground">No entries yet.</p> : (
                    <div className="divide-y divide-border">
                        {shown.map((l) => (
                            <div key={l.id} className={`py-3 flex items-start justify-between gap-3 ${l.reversed || l.reversal ? 'opacity-60' : ''}`}>
                                <button className="text-left min-w-0" onClick={() => openLine(l)}>
                                    <p className="font-medium">{LEDGER_KIND[l.kind] || l.kind}{l.mode ? ` · ${MODE_LABEL[l.mode]}` : ''}{l.reversed ? ' (cancelled)' : ''}</p>
                                    <p className="text-xs text-muted-foreground truncate">{shortDate(l.date)}{l.note ? ` · ${l.note}` : ''}</p>
                                </button>
                                <div className="text-right flex-shrink-0">
                                    <p className={`font-semibold tabular-nums ${l.amount < 0 ? 'text-green-700' : ''}`}>{l.amount < 0 ? '-' : '+'}{rupee(Math.abs(l.amount))}</p>
                                    <p className="text-xs text-muted-foreground tabular-nums">Bal {rupee(l.balance_after)}</p>
                                    {l.ref_type === 'payment' && l.kind === 'payment' && !l.reversed && (
                                        <button className="text-xs text-destructive font-medium inline-flex items-center gap-0.5 mt-1"
                                            onClick={async () => (await askConfirm({ title: 'Cancel this payment?', message: 'A reversing entry will be added to the ledger and to Cash/GPay. The original stays in history.', confirmText: 'Cancel payment' })) && cancelPayment.mutate(l.ref_id)}>
                                            <X size={12} /> Cancel
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {ledger.hasNextPage && (
                    <div className="text-center mt-4">
                        <Button variant="outline" onClick={() => ledger.fetchNextPage()} disabled={ledger.isFetchingNextPage}>Load more</Button>
                    </div>
                )}
            </Card>
            <PartyForm open={editing} onOpenChange={setEditing} type={type} party={party} />
        </div>
    );
}
