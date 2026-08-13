import { useState } from 'react';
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
import { CreditCard, TrendingUp, TrendingDown, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import { getErrorMessage } from '../../../utils/errors';

export default function PaymentList({ payments, loading }) {
    const [deleteTarget, setDeleteTarget] = useState(null);
    const queryClient = useQueryClient();

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            await axiosInstance.delete(`/payments/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success('Payment deleted');
            setDeleteTarget(null);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to delete payment'));
        },
    });

    if (loading) {
        return <div className="text-center py-10">Loading payment history...</div>;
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
            <Card>
                <CardHeader>
                    <CardTitle>Transaction History</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Amount</TableHead>
                                <TableHead>Method</TableHead>
                                <TableHead>Notes</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {payments.map((payment) => (
                                <TableRow key={payment.id}>
                                    <TableCell>{new Date(payment.created_at).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className={payment.entity_type === 'customer' ? 'text-green-600 border-green-200 bg-green-50' : 'text-red-600 border-red-200 bg-red-50'}>
                                            {payment.entity_type === 'customer' ? (
                                                <><TrendingUp className="w-3 h-3 mr-1" /> Received</>
                                            ) : (
                                                <><TrendingDown className="w-3 h-3 mr-1" /> Paid</>
                                            )}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="font-medium">{payment.entity_name}</TableCell>
                                    <TableCell className="font-bold">
                                        {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(payment.amount)}
                                    </TableCell>
                                    <TableCell className="capitalize">{payment.payment_method}</TableCell>
                                    <TableCell className="text-muted-foreground text-sm">{payment.notes || '-'}</TableCell>
                                    <TableCell className="text-right">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-red-500 hover:text-red-600 hover:bg-red-50"
                                            onClick={() => setDeleteTarget(payment)}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will delete the payment of{' '}
                            <strong>
                                {deleteTarget && new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(deleteTarget.amount)}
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
