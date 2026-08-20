import { useState } from 'react';
import { axiosInstance } from '../../../App';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';

export default function SalesReceipt({ open, onOpenChange, saleId }) {
    const [receipt, setReceipt] = useState(null);
    const [loading, setLoading] = useState(false);

    const fetchReceipt = async () => {
        if (!saleId) return;
        setLoading(true);
        try {
            const res = await axiosInstance.get(`/sales/${saleId}/receipt`);
            setReceipt(res.data);
        } catch (error) {
            toast.error('Failed to load receipt');
        } finally {
            setLoading(false);
        }
    };

    // Fetch when dialog opens
    if (open && !receipt && !loading) {
        fetchReceipt();
    }

    // Reset when dialog closes
    const handleOpenChange = (isOpen) => {
        if (!isOpen) setReceipt(null);
        onOpenChange(isOpen);
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(generateHTML());
        printWindow.document.close();
        printWindow.print();
    };

    const generateHTML = () => {
        if (!receipt) return '';
        const items = receipt.items || [];
        return `<!DOCTYPE html>
<html><head><title>Receipt - ${receipt.sale_id}</title>
<style>
    body { font-family: 'Segoe UI', sans-serif; max-width: 380px; margin: 0 auto; padding: 20px; color: #1a1a1a; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
    .shop-name { font-size: 20px; font-weight: 800; margin: 0; }
    .tagline { font-size: 11px; color: #666; margin: 4px 0 0; }
    .sale-id { font-size: 13px; font-weight: 700; background: #f3f4f6; padding: 6px 12px; border-radius: 6px; display: inline-block; margin: 12px 0; font-family: monospace; }
    .section { margin-bottom: 14px; }
    .row { display: flex; justify-content: space-between; font-size: 13px; padding: 3px 0; }
    .row .label { color: #666; }
    .row .value { font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 8px 0; }
    th { text-align: left; padding: 6px 4px; border-bottom: 1px solid #ddd; font-size: 11px; color: #666; text-transform: uppercase; }
    td { padding: 5px 4px; border-bottom: 1px solid #f0f0f0; }
    .total-row { border-top: 2px solid #000; padding-top: 10px; margin-top: 10px; }
    .total-row .row { font-size: 16px; font-weight: 800; }
    .footer { text-align: center; margin-top: 20px; padding-top: 12px; border-top: 1px dashed #ccc; font-size: 11px; color: #888; }
    .status { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
    .status-paid { background: #dcfce7; color: #166534; }
    .status-unpaid { background: #fef2f2; color: #991b1b; }
    @media print { body { margin: 0; } }
</style></head><body>
<div class="header">
    <p class="shop-name">${receipt.shop_name}</p>
    ${receipt.shop_address ? `<p class="tagline">${receipt.shop_address}</p>` : ''}
    ${receipt.shop_phone ? `<p class="tagline">${receipt.shop_phone}</p>` : ''}
    <div class="sale-id">${receipt.sale_id?.slice(0, 8)}</div>
</div>
<div class="section">
    <div class="row"><span class="label">Customer</span><span class="value">${receipt.customer_name}</span></div>
    <div class="row"><span class="label">Payment</span><span class="value">${receipt.payment_method || '—'}</span></div>
</div>
<div class="section">
    <table>
        <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>
        ${items.map((it) => `<tr><td>${it.product_name}</td><td>${it.quantity}</td><td>₹${it.price}</td><td>₹${it.total}</td></tr>`).join('')}
    </table>
</div>
<div class="section">
    <div class="row"><span class="label">Subtotal</span><span class="value">₹${(receipt.subtotal || 0).toFixed(2)}</span></div>
    ${receipt.discount > 0 ? `<div class="row"><span class="label">Discount</span><span class="value">- ₹${receipt.discount.toFixed(2)}</span></div>` : ''}
</div>
<div class="total-row">
    <div class="row"><span>Total</span><span>₹${(receipt.total || 0).toFixed(2)}</span></div>
    <div class="row" style="font-size:12px;margin-top:4px"><span class="label">Payment Status</span><span class="status ${receipt.due_amount > 0 ? 'status-unpaid' : 'status-paid'}">${receipt.due_amount > 0 ? `Due ₹${receipt.due_amount.toFixed(2)}` : 'Paid'}</span></div>
</div>
<div class="footer">
    <p>Date: ${new Date(receipt.date).toLocaleDateString('en-IN')}</p>
    <p>Thank you for your business!</p>
</div>
</body></html>`;
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-[440px]">
                <DialogHeader>
                    <DialogTitle>Sale Receipt</DialogTitle>
                </DialogHeader>

                {loading && <p className="text-center py-8 text-muted-foreground">Loading receipt...</p>}

                {receipt && (
                    <div className="space-y-4">
                        {/* Preview */}
                        <div className="border rounded-lg p-5 bg-muted text-sm space-y-3">
                            <div className="text-center border-b pb-3">
                                <p className="font-bold text-lg">{receipt.shop_name}</p>
                                {receipt.shop_address && <p className="text-xs text-muted-foreground">{receipt.shop_address}</p>}
                                <span className="inline-block mt-2 px-3 py-1 bg-muted rounded-md text-xs font-bold font-mono">{receipt.sale_id?.slice(0, 8)}</span>
                            </div>
                            <div className="space-y-1 text-xs">
                                <div><span className="text-muted-foreground">Customer:</span> <span className="font-medium">{receipt.customer_name}</span></div>
                                {(receipt.items || []).map((it, i) => (
                                    <div key={i} className="flex justify-between">
                                        <span>{it.product_name} × {it.quantity}</span>
                                        <span className="font-medium">₹{it.total}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between items-center pt-3 border-t">
                                <span className="font-bold text-base">Total: ₹{(receipt.total || 0).toFixed(2)}</span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${receipt.due_amount > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                    {receipt.due_amount > 0 ? `Due ₹${receipt.due_amount.toFixed(2)}` : 'Paid'}
                                </span>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3">
                            <Button onClick={handlePrint} className="flex-1 gap-2">
                                <Printer size={16} /> Print Receipt
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
