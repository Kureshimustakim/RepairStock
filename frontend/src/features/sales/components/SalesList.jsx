import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../../utils/errors';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../../../components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ShoppingCart, Eye, Pencil, Trash2 } from 'lucide-react';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import SaleEditDialog from './SaleEditDialog';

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
            <Card>
                <CardHeader>
                    <CardTitle>Sales History</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Customer</TableHead>
                                <TableHead>Items</TableHead>
                                <TableHead>Total</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sales.map((sale) => (
                                <TableRow key={sale.id}>
                                    <TableCell>{new Date(sale.created_at).toLocaleDateString()}</TableCell>
                                    <TableCell className="font-medium">{sale.customer_name}</TableCell>
                                    <TableCell>{sale.items?.length || 0} items</TableCell>
                                    <TableCell className="font-bold">
                                        {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(sale.total)}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={sale.due_amount > 0 ? "destructive" : "success"} className={sale.due_amount > 0 ? "bg-red-500" : "bg-green-500"}>
                                            {sale.due_amount > 0 ? `Due: ₹${sale.due_amount.toFixed(2)}` : 'Paid'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right space-x-1">
                                        <Button variant="ghost" size="sm" onClick={() => onViewSale(sale)}>
                                            <Eye className="w-4 h-4 mr-1" /> View
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => setEditSale(sale)}>
                                            <Pencil className="w-4 h-4 mr-1" /> Edit
                                        </Button>
                                        <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700" onClick={() => handleCancel(sale)}>
                                            <Trash2 className="w-4 h-4 mr-1" /> Cancel
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <SaleEditDialog
                open={!!editSale}
                onOpenChange={(open) => { if (!open) setEditSale(null); }}
                sale={editSale}
            />
        </>
    );
}
