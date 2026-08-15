import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../../utils/errors';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ShoppingCart, Eye, Pencil, Trash2 } from 'lucide-react';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import SaleEditDialog from './SaleEditDialog';

const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function SalesList({ sales, loading, onViewSale }) {
    const [editSale, setEditSale] = useState(null);
    const queryClient = useQueryClient();

    const cancelMutation = useMutation({
        mutationFn: async (saleId) => await axiosInstance.delete(`/sales/${saleId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success('Sale cancelled — stock restored');
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to cancel sale')),
    });

    const handleCancel = (sale) => {
        if (window.confirm(`Cancel sale to "${sale.customer_name}" for ₹${sale.total}? This will restore stock and reverse the balance.`)) {
            cancelMutation.mutate(sale.id);
        }
    };

    if (loading) {
        return <div className="text-center py-10">Loading sales history...</div>;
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
        <>
            <div className="space-y-3">
                {sales.map((sale) => (
                    <Card key={sale.id}>
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="font-semibold truncate">{sale.customer_name}</h3>
                                    <p className="text-xs text-muted-foreground">
                                        {new Date(sale.created_at).toLocaleDateString()} · {sale.items?.length || 0} item(s)
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="font-bold">{formatCurrency(sale.total)}</p>
                                    <Badge variant={sale.due_amount > 0 ? "destructive" : "success"} className="mt-1">
                                        {sale.due_amount > 0 ? `Due: ₹${sale.due_amount.toFixed(2)}` : 'Paid'}
                                    </Badge>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
                                <Button variant="outline" size="sm" onClick={() => onViewSale(sale)}>
                                    <Eye className="w-4 h-4 mr-1" /> View
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setEditSale(sale)}>
                                    <Pencil className="w-4 h-4 mr-1" /> Edit
                                </Button>
                                <Button variant="outline" size="sm" className="text-red-500 hover:text-red-700" onClick={() => handleCancel(sale)}>
                                    <Trash2 className="w-4 h-4 mr-1" /> Cancel
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <SaleEditDialog
                open={!!editSale}
                onOpenChange={(open) => { if (!open) setEditSale(null); }}
                sale={editSale}
            />
        </>
    );
}
