import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../../utils/errors';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ShoppingBag, Eye, Truck, Pencil, Trash2 } from 'lucide-react';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';

const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function PurchaseList({ purchases, loading, onViewPurchase, onEditPurchase }) {
    const queryClient = useQueryClient();

    const deleteMutation = useMutation({
        mutationFn: async (purchaseId) => await axiosInstance.delete(`/purchases/${purchaseId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success('Purchase deleted — stock and balance reversed');
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete purchase')),
    });

    const handleDelete = (purchase) => {
        if (window.confirm(`Delete purchase from "${purchase.supplier_name}" for ₹${purchase.total}? This will reverse stock and supplier balance.`)) {
            deleteMutation.mutate(purchase.id);
        }
    };
    if (loading) {
        return <div className="text-center py-10">Loading purchase history...</div>;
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
                <Card key={purchase.id}>
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-semibold truncate flex items-center gap-2">
                                    <Truck className="w-4 h-4 text-muted-foreground shrink-0" />
                                    <span className="truncate">{purchase.supplier_name}</span>
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(purchase.created_at).toLocaleDateString()} · {purchase.items?.length || 0} item(s) · Paid {formatCurrency(purchase.paid_amount)}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="font-bold">{formatCurrency(purchase.total)}</p>
                                <Badge variant={purchase.due_amount > 0 ? "destructive" : "success"} className="mt-1">
                                    {purchase.due_amount > 0 ? `Due: ₹${purchase.due_amount.toLocaleString('en-IN')}` : 'Paid'}
                                </Badge>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
                            <Button variant="outline" size="sm" onClick={() => onViewPurchase(purchase)}>
                                <Eye className="w-4 h-4 mr-1" /> View
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => onEditPurchase(purchase)}>
                                <Pencil className="w-4 h-4 mr-1" /> Edit
                            </Button>
                            <Button variant="outline" size="sm" className="text-red-500 hover:text-red-700" onClick={() => handleDelete(purchase)}>
                                <Trash2 className="w-4 h-4 mr-1" /> Delete
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
