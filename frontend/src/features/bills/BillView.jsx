import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MessageCircle, Printer, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge, Card, CardsLoading, LoadError, PageHeader, SavedMark, TableLoading } from '@/shared/components';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { MODE_LABEL, dateTime, rupee } from '@/shared/lib/format';
import { useShop } from '@/shared/api/queries';
import { useBill, useCancelBill } from '@/features/bills/api';
import { useParty } from '@/features/parties/api';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import { printPdf, sharePdf } from '@/shared/native/files';
import { askConfirm } from '@/shared/lib/confirm';
import { cn } from '@/shared/lib/utils';

export default function BillView({ kind }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const { data: shop } = useShop();
    const desktop = useIsDesktop();
    const isSale = kind === 'sale';
    const { data: bill, isError, isPlaceholderData, refetch } = useBill(kind, id);
    const partyId = bill && (isSale ? bill.retailer_id : bill.supplier_id);
    const { data: party } = useParty(isSale ? 'retailer' : 'supplier', partyId);
    const cancel = useCancelBill(kind, id);

    if (!bill) {
        return (
            <div className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
                <PageHeader title={isSale ? 'Bill' : 'Purchase'} subtitle={'\u00a0'} back />
                {isError ? <LoadError onRetry={refetch} text={`Couldn't load this ${isSale ? 'bill' : 'purchase'}.`} /> : desktop ? <TableLoading cols={4} right={3} rows={5} /> : <CardsLoading cards={[['', 7]]} />}
            </div>
        );
    }
    const cancelled = bill.status === 'cancelled';
    const pdfPath = `/documents/sale/${id}`;
    const sendWhatsApp = async () => {
        // Opened from the list, its balance may still be on the way: wait for it
        const b = isPlaceholderData ? (await refetch({ cancelRefetch: false })).data : bill;
        if (!b) { toast.error("Couldn't load the bill. Check the internet and try again."); return; }
        // The balance saved with this bill, so an old bill sent today still
        // shows the figures of its own day (older servers: today's balance).
        const outstanding = b.balance_after ?? party?.balance ?? 0;
        openWhatsApp(party?.mobile || b.retailer_mobile, accountMessage({
            retailerName: b.retailer_name, title: `Bill #${b.bill_no}`, shop,
            entries: b.lines.map((l) => ({ label: `${l.qty} x ${l.label}`, amount: l.amount })),
            total: b.total, paidNow: b.paid_now, previous: outstanding - (b.total - b.paid_now), outstanding,
        }));
    };

    const totals = (
        <>
            <div className="flex justify-between font-semibold text-lg"><span>Total</span><span className="tabular-nums">{rupee(bill.total)}</span></div>
            {bill.paid_now > 0 && <div className="flex justify-between text-sm"><span>Paid now ({MODE_LABEL[bill.mode]})</span><span className="tabular-nums">{rupee(bill.paid_now)}</span></div>}
            {bill.total - bill.paid_now > 0 && <div className="flex justify-between text-sm text-muted-foreground"><span>To balance</span><span className="tabular-nums">{rupee(bill.total - bill.paid_now)}</span></div>}
            <div className="flex justify-between text-sm font-medium"><span>{isSale ? 'Total outstanding now' : 'You owe now'}</span><span className="tabular-nums">{party ? rupee(party.balance) : '…'}</span></div>
        </>
    );
    // Phone: only the icon, so everything fits on one row
    const sendButton = (label, Icon, props) => (
        <Button size={desktop ? 'default' : 'icon'} variant="outline" aria-label={label} title={desktop ? undefined : label} className={cn('h-10 flex-shrink-0', desktop ? 'px-4' : 'w-10')} {...props}>
            <Icon aria-hidden="true" />{desktop && label}
        </Button>
    );

    return (
        <div className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
            <PageHeader title={`${isSale ? 'Bill' : 'Purchase'} #${bill.bill_no}`} subtitle={`${isSale ? bill.retailer_name : bill.supplier_name} · ${dateTime(bill.created_at)}`} back
                actions={cancelled && <Badge tone="danger">Cancelled</Badge>} />
            {params.get('new') && !cancelled && (
                <Card className="border-brand/50 bg-brand-soft flex flex-wrap items-center gap-3">
                    <SavedMark />
                    <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-semibold">{isSale ? 'Bill' : 'Purchase'} #{bill.bill_no} is saved</p>
                        <p className="text-[13px] text-ink-2">{isSale ? 'The parts left stock.' : 'The parts are in stock.'}</p>
                    </div>
                    {isSale && <Button className="h-10 max-sm:w-full" onClick={sendWhatsApp}><MessageCircle aria-hidden="true" /> Send on WhatsApp</Button>}
                </Card>
            )}
            {desktop ? (
                <section className="item-in rounded-2xl bg-card border border-border overflow-clip">
                    {bill.bill_ref && <p className="px-5 py-3.5 text-sm text-muted-foreground">Supplier bill no. {bill.bill_ref}</p>}
                    <table className="data-table in-card">
                        <thead>
                            <tr><th scope="col">Part</th><th scope="col" className="text-right">Pieces</th><th scope="col" className="text-right">{isSale ? 'Rate' : 'Cost'}</th><th scope="col" className="text-right">Amount</th></tr>
                        </thead>
                        <tbody className="tabular-nums">
                            {bill.lines.map((l) => (
                                <tr key={l.stock_id}>
                                    <td className="font-medium">{l.label}</td>
                                    <td className="text-right text-ink-2">{l.qty}</td>
                                    <td className="text-right text-ink-2">{rupee(isSale ? l.rate : l.cost)}</td>
                                    <td className="text-right font-medium">{rupee(l.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="border-t border-border px-5 py-4"><div className="ml-auto max-w-xs space-y-1.5">{totals}</div></div>
                </section>
            ) : (
            <Card>
                {bill.bill_ref && <p className="text-sm text-muted-foreground mb-2">Supplier bill no. {bill.bill_ref}</p>}
                <div className="divide-y divide-border">
                    {bill.lines.map((l) => (
                        <div key={l.stock_id} className="py-2 flex justify-between gap-3">
                            <div className="min-w-0"><p className="font-medium truncate">{l.label}</p><p className="text-xs text-muted-foreground">{l.qty} × {rupee(isSale ? l.rate : l.cost)}</p></div>
                            <span className="font-medium tabular-nums">{rupee(l.amount)}</span>
                        </div>
                    ))}
                </div>
                <div className="border-t border-border mt-2 pt-3 space-y-1">{totals}</div>
            </Card>
            )}
            {/* One row: the buttons to send the bill, then Open ledger and Cancel */}
            <div className="flex items-center gap-1.5 lg:gap-2 lg:flex-wrap">
                {isSale && (
                    <>
                        {sendButton('WhatsApp', MessageCircle, { variant: 'default', onClick: sendWhatsApp, disabled: cancelled })}
                        {sendButton('Share bill', Share2, { onClick: () => sharePdf(pdfPath, `bill-${bill.bill_no}.pdf`, 'Bill') })}
                        {sendButton('Print', Printer, { onClick: () => printPdf(pdfPath, `bill-${bill.bill_no}.pdf`) })}
                    </>
                )}
                <Button variant="outline" className="max-lg:flex-1 min-w-0 h-10 max-lg:px-1.5 text-[13px] sm:text-sm" onClick={() => navigate(`${isSale ? '/retailers' : '/suppliers'}/${partyId}`)}>Open ledger</Button>
                {!cancelled && (
                    <Button variant="outline" className="max-lg:flex-1 lg:ml-auto min-w-0 h-10 max-lg:px-1.5 text-[13px] sm:text-sm text-destructive border-destructive/40 hover:bg-destructive-soft active:bg-destructive-soft" disabled={cancel.isPending}
                        onClick={async () => (await askConfirm({ title: `Cancel this ${isSale ? 'bill' : 'purchase'}?`, message: 'Stock, ledger and money will be reversed. The original stays in history.', confirmText: `Cancel ${isSale ? 'bill' : 'purchase'}` })) && cancel.mutate()}>
                        Cancel {isSale ? 'bill' : 'purchase'}
                    </Button>
                )}
            </div>
        </div>
    );
}
