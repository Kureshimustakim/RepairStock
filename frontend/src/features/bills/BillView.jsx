import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Printer, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, Loading, PageHeader } from '@/shared/components';
import { get, post } from '@/shared/api/client';
import { MODE_LABEL, dateTime, rupee } from '@/shared/lib/format';
import { useSave, useShop } from '@/shared/api/queries';
import { accountMessage, openWhatsApp } from '@/shared/native/whatsapp';
import { printPdf, sharePdf } from '@/shared/native/files';
import { askConfirm } from '@/shared/lib/confirm';

export default function BillView({ kind }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: shop } = useShop();
    const isSale = kind === 'sale';
    const path = isSale ? '/sales' : '/purchases';
    const { data: bill, isLoading } = useQuery({ queryKey: [path, id], queryFn: () => get(`${path}/${id}`) });
    const partyId = bill && (isSale ? bill.retailer_id : bill.supplier_id);
    const { data: party } = useQuery({ queryKey: [isSale ? '/retailers' : '/suppliers', partyId], queryFn: () => get(`${isSale ? '/retailers' : '/suppliers'}/${partyId}`), enabled: !!partyId });
    const cancel = useSave(() => post(`${path}/${id}/cancel`), { success: 'Cancelled. Stock, ledger and money were reversed.' });

    if (isLoading || !bill) return <Loading />;
    const cancelled = bill.status === 'cancelled';
    const pdfPath = `/documents/sale/${id}`;
    const sendWhatsApp = () => {
        // The balance saved with this bill, so an old bill sent today still
        // shows the figures of its own day (older servers: today's balance).
        const outstanding = bill.balance_after ?? party?.balance ?? 0;
        openWhatsApp(party?.mobile || bill.retailer_mobile, accountMessage({
            retailerName: bill.retailer_name, title: `Bill #${bill.bill_no}`, shop,
            entries: bill.lines.map((l) => ({ label: `${l.qty} x ${l.label}`, amount: l.amount })),
            total: bill.total, paidNow: bill.paid_now, previous: outstanding - (bill.total - bill.paid_now), outstanding,
        }));
    };

    return (
        <div className="max-w-2xl space-y-4">
            <PageHeader title={`${isSale ? 'Bill' : 'Purchase'} #${bill.bill_no}`} subtitle={`${isSale ? bill.retailer_name : bill.supplier_name} · ${dateTime(bill.created_at)}`} back
                actions={cancelled && <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700">Cancelled</span>} />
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
                <div className="border-t border-border mt-2 pt-3 space-y-1">
                    <div className="flex justify-between font-semibold text-lg"><span>Total</span><span className="tabular-nums">{rupee(bill.total)}</span></div>
                    {bill.paid_now > 0 && <div className="flex justify-between text-sm"><span>Paid now ({MODE_LABEL[bill.mode]})</span><span className="tabular-nums">{rupee(bill.paid_now)}</span></div>}
                    {bill.total - bill.paid_now > 0 && <div className="flex justify-between text-sm text-muted-foreground"><span>To balance</span><span className="tabular-nums">{rupee(bill.total - bill.paid_now)}</span></div>}
                    {party && <div className="flex justify-between text-sm font-medium"><span>{isSale ? 'Total outstanding now' : 'You owe now'}</span><span className="tabular-nums">{rupee(party.balance)}</span></div>}
                </div>
            </Card>
            {/* One row: icon buttons to send the bill, then Open ledger and Cancel */}
            <div className="flex items-center gap-1.5">
                {isSale && (
                    <>
                        <Button size="icon" onClick={sendWhatsApp} disabled={cancelled} aria-label="WhatsApp" title="WhatsApp" className="h-10 w-10 flex-shrink-0"><MessageCircle className="w-5 h-5" /></Button>
                        <Button size="icon" variant="outline" onClick={() => sharePdf(pdfPath, `bill-${bill.bill_no}.pdf`, 'Bill')} aria-label="Share bill" title="Share bill" className="h-10 w-10 flex-shrink-0"><Share2 className="w-5 h-5" /></Button>
                        <Button size="icon" variant="outline" onClick={() => printPdf(pdfPath, `bill-${bill.bill_no}.pdf`)} aria-label="Print" title="Print" className="h-10 w-10 flex-shrink-0"><Printer className="w-5 h-5" /></Button>
                    </>
                )}
                <Button variant="outline" className="flex-1 min-w-0 h-10 px-1.5 text-[13px] sm:text-sm" onClick={() => navigate(`${isSale ? '/retailers' : '/suppliers'}/${partyId}`)}>Open ledger</Button>
                {!cancelled && (
                    <Button variant="outline" className="flex-1 min-w-0 h-10 px-1.5 text-[13px] sm:text-sm text-destructive border-destructive/40 hover:text-destructive" disabled={cancel.isPending}
                        onClick={async () => (await askConfirm({ title: `Cancel this ${isSale ? 'bill' : 'purchase'}?`, message: 'Stock, ledger and money will be reversed. The original stays in history.', confirmText: `Cancel ${isSale ? 'bill' : 'purchase'}` })) && cancel.mutate()}>
                        Cancel {isSale ? 'bill' : 'purchase'}
                    </Button>
                )}
            </div>
        </div>
    );
}
