import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Separator } from '../../../components/ui/separator';
import { Pencil, Trash2, Printer } from 'lucide-react';

const fmt = (val) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function SaleViewDialog({ open, onOpenChange, sale, onEdit, onCancelSale, onPrintReceipt }) {
    if (!sale) return null;

    const paymentMethodLabel = {
        cash: 'Cash', card: 'Card', upi: 'UPI', debit: 'Debit',
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center justify-between pr-8">
                        <DialogTitle>Sale Details</DialogTitle>
                        <div className="flex items-center gap-1">
                            {onPrintReceipt && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onPrintReceipt} aria-label="Print receipt">
                                    <Printer className="w-4 h-4" />
                                </Button>
                            )}
                            {onEdit && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} aria-label="Edit sale">
                                    <Pencil className="w-4 h-4" />
                                </Button>
                            )}
                            {onCancelSale && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50" onClick={onCancelSale} aria-label="Cancel sale">
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogHeader>

                {/* Header info */}
                <div className="flex justify-between text-sm text-muted-foreground mb-1">
                    <span>{new Date(sale.created_at).toLocaleString()}</span>
                    <Badge variant={sale.due_amount > 0 ? 'destructive' : 'success'}>
                        {sale.due_amount > 0 ? 'Partial / Due' : 'Fully Paid'}
                    </Badge>
                </div>

                {/* Customer */}
                <div className="rounded-md border p-3 bg-muted/30 space-y-1 text-sm">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Customer</span>
                        <span className="font-semibold">{sale.customer_name}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Type</span>
                        <span>{sale.customer_type === 'B2B' ? 'Retailer (B2B)' : 'Walk-in (B2C)'}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Payment Method</span>
                        <span className="capitalize">{paymentMethodLabel[sale.payment_method] ?? sale.payment_method}</span>
                    </div>
                </div>

                {/* Items */}
                <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Items</p>
                    {sale.items?.map((item, i) => (
                        <div key={i} className="flex justify-between text-sm py-1.5 border-b last:border-0">
                            <div>
                                <span className="font-medium">{item.product_name}</span>
                                <span className="text-muted-foreground ml-2 text-xs">× {item.quantity} @ {fmt(item.price)}</span>
                            </div>
                            <span className="font-semibold">{fmt(item.total)}</span>
                        </div>
                    ))}
                </div>

                {/* Totals */}
                <div className="space-y-1.5 text-sm pt-1">
                    <Separator />
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span>{fmt(sale.subtotal)}</span>
                    </div>
                    {sale.discount > 0 && (
                        <div className="flex justify-between text-green-600">
                            <span>Discount</span>
                            <span>- {fmt(sale.discount)}</span>
                        </div>
                    )}
                    <Separator />
                    <div className="flex justify-between font-bold text-base">
                        <span>Total</span>
                        <span>{fmt(sale.total)}</span>
                    </div>
                    <div className="flex justify-between text-green-600">
                        <span>Paid</span>
                        <span>{fmt(sale.paid_amount)}</span>
                    </div>
                    {sale.due_amount > 0 && (
                        <div className="flex justify-between text-red-500 font-semibold">
                            <span>Balance Due</span>
                            <span>{fmt(sale.due_amount)}</span>
                        </div>
                    )}
                </div>

                {sale.notes && (
                    <p className="text-xs text-muted-foreground border-t pt-2">Notes: {sale.notes}</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
