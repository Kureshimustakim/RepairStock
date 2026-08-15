import { useState } from 'react';
import { axiosInstance } from '../../../App';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Printer, Download } from 'lucide-react';
import { toast } from 'sonner';

export default function RepairReceipt({ open, onOpenChange, jobId }) {
    const [receipt, setReceipt] = useState(null);
    const [loading, setLoading] = useState(false);

    const fetchReceipt = async () => {
        if (!jobId) return;
        setLoading(true);
        try {
            const res = await axiosInstance.get(`/repair-jobs/${jobId}/receipt`);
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
        const parts = receipt.parts_used || [];
        return `<!DOCTYPE html>
<html><head><title>Receipt - ${receipt.job_id}</title>
<style>
    body { font-family: 'Segoe UI', sans-serif; max-width: 380px; margin: 0 auto; padding: 20px; color: #1a1a1a; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px; }
    .shop-name { font-size: 20px; font-weight: 800; margin: 0; }
    .tagline { font-size: 11px; color: #666; margin: 4px 0 0; }
    .job-id { font-size: 14px; font-weight: 700; background: #f3f4f6; padding: 6px 12px; border-radius: 6px; display: inline-block; margin: 12px 0; }
    .section { margin-bottom: 14px; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #666; margin-bottom: 6px; letter-spacing: 0.5px; }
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
    <p class="shop-name">Real Mobile Care</p>
    <p class="tagline">RepairStock — Your Trusted Repair Partner</p>
    <div class="job-id">${receipt.job_id}</div>
</div>
<div class="section">
    <div class="section-title">Customer</div>
    <div class="row"><span class="label">Name</span><span class="value">${receipt.customer_name}</span></div>
    <div class="row"><span class="label">Phone</span><span class="value">${receipt.customer_phone}</span></div>
</div>
<div class="section">
    <div class="section-title">Device</div>
    <div class="row"><span class="label">Model</span><span class="value">${receipt.device_model}</span></div>
    ${receipt.imei ? `<div class="row"><span class="label">IMEI</span><span class="value">${receipt.imei}</span></div>` : ''}
    <div class="row"><span class="label">Problem</span><span class="value">${receipt.problem}</span></div>
</div>
${parts.length > 0 ? `
<div class="section">
    <div class="section-title">Parts Used</div>
    <table>
        <tr><th>Part</th><th>Qty</th><th>Price</th><th>Total</th></tr>
        ${parts.map(p => `<tr><td>${p.product_name}</td><td>${p.quantity}</td><td>₹${p.unit_price}</td><td>₹${p.quantity * p.unit_price}</td></tr>`).join('')}
    </table>
</div>` : ''}
<div class="total-row">
    <div class="row"><span>Total Cost</span><span>₹${(receipt.actual_cost || receipt.cost_estimate || 0).toFixed(2)}</span></div>
    <div class="row" style="font-size:12px;margin-top:4px"><span class="label">Payment</span><span class="status ${receipt.payment_status === 'Paid' ? 'status-paid' : 'status-unpaid'}">${receipt.payment_status}</span></div>
</div>
<div class="footer">
    <p>Date: ${new Date(receipt.date).toLocaleDateString('en-IN')}</p>
    <p>Thank you for choosing Real Mobile Care!</p>
</div>
</body></html>`;
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-[440px]">
                <DialogHeader>
                    <DialogTitle>Repair Receipt</DialogTitle>
                </DialogHeader>

                {loading && <p className="text-center py-8 text-muted-foreground">Loading receipt...</p>}

                {receipt && (
                    <div className="space-y-4">
                        {/* Preview */}
                        <div className="border rounded-lg p-5 bg-muted text-sm space-y-3">
                            <div className="text-center border-b pb-3">
                                <p className="font-bold text-lg">Real Mobile Care</p>
                                <p className="text-xs text-muted-foreground">RepairStock — Your Trusted Repair Partner</p>
                                <span className="inline-block mt-2 px-3 py-1 bg-muted rounded-md text-xs font-bold">{receipt.job_id}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div><span className="text-muted-foreground">Customer:</span> <span className="font-medium">{receipt.customer_name}</span></div>
                                <div><span className="text-muted-foreground">Phone:</span> <span className="font-medium">{receipt.customer_phone}</span></div>
                                <div><span className="text-muted-foreground">Device:</span> <span className="font-medium">{receipt.device_model}</span></div>
                                <div><span className="text-muted-foreground">Problem:</span> <span className="font-medium">{receipt.problem}</span></div>
                            </div>
                            <div className="flex justify-between items-center pt-3 border-t">
                                <span className="font-bold text-base">Total: ₹{(receipt.actual_cost || receipt.cost_estimate || 0).toFixed(2)}</span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${receipt.payment_status === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                    {receipt.payment_status}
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
