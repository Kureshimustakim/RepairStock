import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Separator } from '../../../components/ui/separator';
import { Truck, Pencil, Trash2, IndianRupee } from 'lucide-react';

const fmt = (val) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function PurchaseViewDialog({ open, onOpenChange, purchase, onEdit, onDeletePurchase }) {
    const navigate = useNavigate();
    if (!purchase) return null;

    const methodLabel = {
        cash: 'Cash', bank_transfer: 'Bank Transfer', credit: 'Credit',
    };

    const isOverdue = purchase.due_amount > 0 && purchase.due_date
        && new Date(purchase.due_date) < new Date().setHours(0, 0, 0, 0);

    const payNow = () => {
        onOpenChange(false);
        navigate('/staff/payments', {
            state: {
                autoOpen: true,
                prefill: {
                    entity_type: 'supplier',
                    entity_id: purchase.supplier_id,
                    amount: purchase.due_amount,
                    notes: `${purchase.reference_number || ''} ${purchase.invoice_number ? `(Inv# ${purchase.invoice_number})` : ''}`.trim(),
                },
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center justify-between pr-8">
                        <DialogTitle>Purchase Details</DialogTitle>
                        <div className="flex items-center gap-1">
                            {onEdit && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} aria-label="Edit purchase">
                                    <Pencil className="w-4 h-4" />
                                </Button>
                            )}
                            {onDeletePurchase && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50" onClick={onDeletePurchase} aria-label="Delete purchase">
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogHeader>

                {/* Header */}
                <div className="flex justify-between items-center text-sm text-muted-foreground mb-1">
                    <span>{new Date(purchase.created_at).toLocaleString()}</span>
                    <div className="flex items-center gap-1.5">
                        {isOverdue && <Badge variant="destructive" className="bg-red-700 hover:bg-red-700">Overdue</Badge>}
                        <Badge variant={purchase.due_amount > 0 ? 'destructive' : 'success'}>
                            {purchase.due_amount > 0 ? 'Partial / Due' : 'Fully Paid'}
                        </Badge>
                    </div>
                </div>

                {/* Supplier */}
                <div className="rounded-md border p-3 bg-muted/30 space-y-1 text-sm">
                    <div className="flex justify-between items-center">
                        <span className="text-muted-foreground flex items-center gap-1">
                            <Truck className="w-3 h-3" /> Supplier
                        </span>
                        <span className="font-semibold">{purchase.supplier_name}</span>
                    </div>
                    {purchase.reference_number && (
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Reference #</span>
                            <span className="font-mono">{purchase.reference_number}</span>
                        </div>
                    )}
                    {purchase.invoice_number && (
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Invoice #</span>
                            <span>{purchase.invoice_number}</span>
                        </div>
                    )}
                    {purchase.due_date && (
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Due Date</span>
                            <span className={isOverdue ? 'font-semibold text-red-600' : ''}>
                                {new Date(purchase.due_date).toLocaleDateString()}
                            </span>
                        </div>
                    )}
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Payment Method</span>
                        <span className="capitalize">{methodLabel[purchase.payment_method] ?? purchase.payment_method}</span>
                    </div>
                </div>

                {/* Items */}
                <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Items</p>
                    {purchase.items?.map((item, i) => (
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
                    <div className="flex justify-between font-bold text-base">
                        <span>Total</span>
                        <span>{fmt(purchase.total)}</span>
                    </div>
                    <div className="flex justify-between text-green-600">
                        <span>Paid</span>
                        <span>{fmt(purchase.paid_amount)}</span>
                    </div>
                    {purchase.due_amount > 0 && (
                        <div className="flex justify-between text-red-500 font-semibold">
                            <span>Balance Due</span>
                            <span>{fmt(purchase.due_amount)}</span>
                        </div>
                    )}
                </div>

                {purchase.due_amount > 0 && (
                    <Button onClick={payNow} className="w-full gap-2">
                        <IndianRupee className="w-4 h-4" /> Pay {fmt(purchase.due_amount)} Now
                    </Button>
                )}

                {purchase.notes && (
                    <p className="text-xs text-muted-foreground border-t pt-2">Notes: {purchase.notes}</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
