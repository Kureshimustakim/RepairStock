import { useState } from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '../../../components/ui/alert-dialog';
import { CreditCard, TrendingUp, TrendingDown, Trash2, Pencil, Loader2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import { getErrorMessage } from '../../../utils/errors';
import ListSkeleton from '../../../components/ListSkeleton';

const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

export default function PaymentList({ payments, loading, onLoadMore, hasMore, loadingMore }) {
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [editTarget, setEditTarget] = useState(null);
    const [editAmount, setEditAmount] = useState('');
    const queryClient = useQueryClient();

    const invalidateAfterChange = () => {
        queryClient.invalidateQueries({ queryKey: ['payments'] });
        queryClient.invalidateQueries({ queryKey: ['customers'] });
        queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        queryClient.invalidateQueries({ queryKey: ['sales'] });
        queryClient.invalidateQueries({ queryKey: ['purchases'] });
        queryClient.invalidateQueries({ queryKey: ['repair-jobs'] });
    };

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            await axiosInstance.delete(`/payments/${id}`);
        },
        onSuccess: () => {
            invalidateAfterChange();
            toast.success('Payment deleted');
            setDeleteTarget(null);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to delete payment'));
        },
    });

    const editMutation = useMutation({
        mutationFn: async ({ id, amount }) => {
            await axiosInstance.put(`/payments/${id}`, { amount });
        },
        onSuccess: () => {
            invalidateAfterChange();
            toast.success('Payment updated');
            setEditTarget(null);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to update payment'));
        },
    });

    if (loading) {
        return <ListSkeleton />;
    }

    if (!payments?.length) {
        return (
            <Card className="min-h-[400px] flex flex-col items-center justify-center text-center p-6">
                <div className="rounded-full bg-muted p-6 mb-4">
                    <CreditCard className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg">No payments recorded</h3>
                <p className="text-muted-foreground">Record a payment to see history here.</p>
            </Card>
        );
    }

    return (
        <>
            <div className="space-y-3">
                {payments.map((payment) => (
                    <Card key={payment.id}>
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h3 className="font-semibold truncate">{payment.entity_name}</h3>
                                    <p className="text-xs text-muted-foreground truncate">
                                        {new Date(payment.created_at).toLocaleDateString()} · <span className="capitalize">{payment.payment_method}</span>
                                        {payment.notes ? ` · ${payment.notes}` : ''}
                                        {payment.created_by && ` · by ${payment.created_by}`}
                                    </p>
                                </div>
                                <div className="flex items-start gap-1 shrink-0">
                                    <div className="text-right">
                                        <p className="font-bold">{formatCurrency(payment.amount)}</p>
                                        <Badge variant="outline" className={`mt-1 ${payment.entity_type === 'customer' ? 'text-green-600 border-green-200 bg-green-50' : 'text-red-600 border-red-200 bg-red-50'}`}>
                                            {payment.entity_type === 'customer' ? (
                                                <><TrendingUp className="w-3 h-3 mr-1" /> Received</>
                                            ) : payment.entity_type === 'expense' ? (
                                                <><TrendingDown className="w-3 h-3 mr-1" /> Expense</>
                                            ) : (
                                                <><TrendingDown className="w-3 h-3 mr-1" /> Paid</>
                                            )}
                                        </Badge>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 -mt-1"
                                        onClick={() => { setEditTarget(payment); setEditAmount(String(payment.amount)); }}
                                        aria-label="Edit payment amount"
                                    >
                                        <Pencil className="w-4 h-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 -mt-1 -mr-1 text-red-500 hover:text-red-600 hover:bg-red-50"
                                        onClick={() => setDeleteTarget(payment)}
                                        aria-label="Delete payment"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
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

            <Dialog open={!!editTarget} onOpenChange={(open) => { if (!open) setEditTarget(null); }}>
                <DialogContent className="sm:max-w-[360px]">
                    <DialogHeader>
                        <DialogTitle>Edit Payment Amount</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            {editTarget?.entity_name} · {editTarget?.payment_method}
                        </p>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-amount">Amount (₹)</Label>
                            <Input
                                id="edit-amount"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={editAmount}
                                onChange={(e) => setEditAmount(e.target.value)}
                            />
                        </div>
                        <Button
                            className="w-full gap-2"
                            disabled={editMutation.isPending || !editAmount || parseFloat(editAmount) <= 0}
                            onClick={() => editMutation.mutate({ id: editTarget.id, amount: parseFloat(editAmount) })}
                        >
                            {editMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Save
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will delete the payment of{' '}
                            <strong>
                                {deleteTarget && formatCurrency(deleteTarget.amount)}
                            </strong>{' '}
                            from <strong>{deleteTarget?.entity_name}</strong> and reverse the balance adjustment. This cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={() => deleteMutation.mutate(deleteTarget.id)}
                            disabled={deleteMutation.isPending}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
