import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { axiosInstance } from '../../../App';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { FileText, Share2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { openFile } from '../../../utils/saveFile';
import { shareBinaryFile } from '../../../utils/shareFile';

export default function SalesReceipt({ open, onOpenChange, saleId }) {
    const [receipt, setReceipt] = useState(null);
    const [loading, setLoading] = useState(false);
    const [viewing, setViewing] = useState(false);
    const [sharing, setSharing] = useState(false);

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

    const fetchPdf = async () => {
        const res = await axiosInstance.get(`/sales/${saleId}/receipt/pdf`, { responseType: 'arraybuffer' });
        return res.data;
    };

    const handleView = async () => {
        if (!receipt) return;
        setViewing(true);
        try {
            const data = await fetchPdf();
            const fileName = `receipt_${receipt.sale_id.slice(0, 8)}.pdf`;
            if (Capacitor.isNativePlatform()) {
                await openFile(data, fileName);
            } else {
                const blob = new Blob([data], { type: 'application/pdf' });
                window.open(window.URL.createObjectURL(blob), '_blank');
            }
        } catch (err) {
            toast.error('Failed to open receipt');
        } finally {
            setViewing(false);
        }
    };

    const handleShare = async () => {
        if (!receipt) return;
        setSharing(true);
        try {
            const data = await fetchPdf();
            const fileName = `receipt_${receipt.sale_id.slice(0, 8)}.pdf`;
            await shareBinaryFile(data, fileName, { title: `Receipt — ${receipt.sale_id}`, dialogTitle: 'Share Receipt' });
        } catch (err) {
            // User cancelling the native share sheet also lands here -- don't
            // show an error toast for that, only for a real failure.
            if (err?.message && !/cancel/i.test(err.message)) {
                toast.error('Failed to share receipt');
            }
        } finally {
            setSharing(false);
        }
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
                            <Button onClick={handleView} disabled={viewing} variant="outline" className="flex-1 gap-2">
                                {viewing ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} View Receipt
                            </Button>
                            <Button onClick={handleShare} disabled={sharing} className="flex-1 gap-2">
                                {sharing ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />} Share Receipt
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
