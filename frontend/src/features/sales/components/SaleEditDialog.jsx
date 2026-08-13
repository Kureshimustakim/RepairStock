import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Badge } from '../../../components/ui/badge';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { getErrorMessage } from '../../../utils/errors';

const fmt = (val) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

const schema = z.object({
    paid_amount: z.coerce.number().min(0, 'Must be 0 or more'),
    payment_method: z.enum(['cash', 'card', 'upi', 'debit']),
    notes: z.string().optional(),
});

export default function SaleEditDialog({ open, onOpenChange, sale }) {
    const queryClient = useQueryClient();

    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { paid_amount: 0, payment_method: 'cash', notes: '' },
    });

    useEffect(() => {
        if (sale) {
            form.reset({
                paid_amount: sale.paid_amount ?? 0,
                payment_method: sale.payment_method ?? 'cash',
                notes: sale.notes ?? '',
            });
        }
    }, [sale, open, form]);

    const mutation = useMutation({
        mutationFn: async (values) => {
            await axiosInstance.put(`/sales/${sale.id}`, values);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success('Sale updated');
            onOpenChange(false);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to update sale'));
        },
    });

    if (!sale) return null;

    const paidWatch = form.watch('paid_amount');
    const previewDue = Math.max(0, sale.total - (Number(paidWatch) || 0));

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Edit Sale</DialogTitle>
                </DialogHeader>

                {/* Sale summary */}
                <div className="rounded-md border p-3 space-y-2 text-sm bg-muted/40">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Customer</span>
                        <span className="font-medium">{sale.customer_name}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Total</span>
                        <span className="font-bold">{fmt(sale.total)}</span>
                    </div>
                    <div className="border-t pt-2">
                        <p className="text-xs text-muted-foreground mb-1">Items</p>
                        {sale.items?.map((item, i) => (
                            <div key={i} className="flex justify-between text-xs">
                                <span>{item.product_name} × {item.quantity}</span>
                                <span>{fmt(item.total)}</span>
                            </div>
                        ))}
                    </div>
                </div>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(mutation.mutate)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="paid_amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Paid Amount</FormLabel>
                                    <FormControl>
                                        <Input type="number" step="0.01" min="0" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="flex items-center justify-between text-sm px-1">
                            <span className="text-muted-foreground">Due after update</span>
                            <Badge className={previewDue > 0 ? 'bg-red-500' : 'bg-green-500'}>
                                {previewDue > 0 ? fmt(previewDue) : 'Fully Paid'}
                            </Badge>
                        </div>

                        <FormField
                            control={form.control}
                            name="payment_method"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Payment Method</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select method" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="cash">Cash</SelectItem>
                                            <SelectItem value="card">Card</SelectItem>
                                            <SelectItem value="upi">UPI</SelectItem>
                                            <SelectItem value="debit">Debit</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Notes</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Optional notes" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <Button type="submit" className="w-full" disabled={mutation.isPending}>
                            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Update Sale
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
