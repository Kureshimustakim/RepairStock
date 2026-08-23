import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import ListSkeleton from '../../../components/ListSkeleton';
import { ShoppingBag, Truck, Loader2 } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

const isOverdue = (purchase) =>
    purchase.due_amount > 0 && purchase.due_date && new Date(purchase.due_date) < new Date().setHours(0, 0, 0, 0);

export default function PurchaseList({ purchases, loading, onViewPurchase, onLoadMore, hasMore, loadingMore }) {
    if (loading) {
        return <ListSkeleton />;
    }

    if (!purchases?.length) {
        return (
            <Card className="min-h-[400px] flex flex-col items-center justify-center text-center p-6">
                <div className="rounded-full bg-muted p-6 mb-4">
                    <ShoppingBag className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg">No purchases recorded</h3>
                <p className="text-muted-foreground">Start by recording a new purchase order.</p>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {purchases.map((purchase) => (
                <Card
                    key={purchase.id}
                    className="cursor-pointer hover:border-primary transition-colors"
                    onClick={() => onViewPurchase(purchase)}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-semibold truncate flex items-center gap-2">
                                    <Truck className="w-4 h-4 text-muted-foreground shrink-0" />
                                    <span className="truncate">{purchase.supplier_name}</span>
                                    {purchase.reference_number && (
                                        <span className="text-[10px] font-mono text-muted-foreground bg-secondary px-1 rounded shrink-0">
                                            {purchase.reference_number}
                                        </span>
                                    )}
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(purchase.created_at).toLocaleDateString()} · {purchase.items?.length || 0} item(s) · Paid {formatCurrency(purchase.paid_amount)}
                                    {purchase.invoice_number && ` · Inv# ${purchase.invoice_number}`}
                                    {purchase.created_by && ` · by ${purchase.created_by}`}
                                </p>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                                <p className="font-bold">{formatCurrency(purchase.total)}</p>
                                <Badge variant={purchase.due_amount > 0 ? "destructive" : "success"} className="block w-fit ml-auto">
                                    {purchase.due_amount > 0 ? `Due: ₹${purchase.due_amount.toLocaleString('en-IN')}` : 'Paid'}
                                </Badge>
                                {isOverdue(purchase) && (
                                    <Badge variant="destructive" className="block w-fit ml-auto bg-red-700 hover:bg-red-700">
                                        Overdue
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
            {hasMore && (
                <Button variant="outline" className="w-full gap-2" onClick={onLoadMore} disabled={loadingMore}>
                    {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />} Load More
                </Button>
            )}
        </div>
    );
}
