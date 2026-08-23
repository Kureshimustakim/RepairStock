import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import ListSkeleton from '../../../components/ListSkeleton';
import { ShoppingCart, Loader2 } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function SalesList({ sales, loading, onViewSale, onLoadMore, hasMore, loadingMore }) {
    if (loading) {
        return <ListSkeleton />;
    }

    if (!sales?.length) {
        return (
            <Card className="min-h-[400px] flex flex-col items-center justify-center text-center p-6">
                <div className="rounded-full bg-muted p-6 mb-4">
                    <ShoppingCart className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg">No sales recorded yet</h3>
                <p className="text-muted-foreground">Start selling to see your history here.</p>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {sales.map((sale) => (
                <Card
                    key={sale.id}
                    className="cursor-pointer hover:border-primary transition-colors"
                    onClick={() => onViewSale(sale)}
                >
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-semibold truncate">{sale.customer_name}</h3>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(sale.created_at).toLocaleDateString()} · {sale.items?.length || 0} item(s)
                                    {sale.created_by && ` · by ${sale.created_by}`}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="font-bold">{formatCurrency(sale.total)}</p>
                                <Badge variant={sale.due_amount > 0 ? "destructive" : "success"} className="mt-1">
                                    {sale.due_amount > 0 ? `Due: ₹${sale.due_amount.toFixed(2)}` : 'Paid'}
                                </Badge>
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
