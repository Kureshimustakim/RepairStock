import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const paymentSchema = z.object({
    entity_type: z.enum(['customer', 'supplier', 'expense']),
    entity_id: z.string().min(1, 'Please select an entity'),
    amount: z.coerce.number().min(1, 'Amount must be greater than 0'),
    payment_method: z.string(),
    notes: z.string().optional(),
});

const EXPENSE_CATEGORIES = [
    { id: 'rent', name: 'Rent' },
    { id: 'electricity', name: 'Electricity' },
    { id: 'salary', name: 'Salary / Wages' },
    { id: 'maintenance', name: 'Maintenance & Repairs' },
    { id: 'supplies', name: 'Supplies' },
    { id: 'transport', name: 'Transport' },
    { id: 'other', name: 'Other' },
];

export default function PaymentDialog({ open, onOpenChange, prefill = null }) {
    const queryClient = useQueryClient();
    const [entities, setEntities] = useState([]);

    // Fetch Data
    const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: async () => (await axiosInstance.get('/customers')).data });
    const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: async () => (await axiosInstance.get('/suppliers')).data });

    const form = useForm({
        resolver: zodResolver(paymentSchema),
        defaultValues: {
            entity_type: 'customer',
            entity_id: '',
            amount: '',
            payment_method: 'cash',
            notes: ''
        }
    });

    const entityType = form.watch('entity_type');
    const skipEntityResetRef = useRef(false);

    useEffect(() => {
        if (entityType === 'expense') {
            setEntities(EXPENSE_CATEGORIES);
        } else {
            setEntities(entityType === 'customer' ? customers : suppliers);
        }
        if (skipEntityResetRef.current) {
            // This repopulation was caused by the prefill reset below, not a
            // manual type switch -- don't clear the entity_id it just set.
            skipEntityResetRef.current = false;
            return;
        }
        form.setValue('entity_id', '');
    }, [entityType, customers, suppliers]);

    // A Purchase's "Pay Now" shortcut arrives with a specific entity + amount
    // pre-filled.
    useEffect(() => {
        if (open && prefill) {
            skipEntityResetRef.current = true;
            form.reset({
                entity_type: prefill.entity_type || 'customer',
                entity_id: prefill.entity_id || '',
                amount: prefill.amount ?? '',
                payment_method: 'cash',
                notes: prefill.notes || '',
            });
        } else if (!open) {
            form.reset({ entity_type: 'customer', entity_id: '', amount: '', payment_method: 'cash', notes: '' });
        }
    }, [open, prefill]);

    const mutation = useMutation({
        mutationFn: async (values) => {
            const entity = entities.find(e => e.id === values.entity_id);
            const payload = {
                ...values,
                entity_name: entity ? entity.name : ''
            };
            await axiosInstance.post('/payments', payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            // A customer payment can auto-mark a fully-covered repair Paid
            // server-side (see payments.py) -- without this, the Repairs
            // board and Dashboard would keep showing stale data for up to
            // the query staleTime (60s) or until an unrelated refetch.
            queryClient.invalidateQueries({ queryKey: ['repair-jobs'] });
            queryClient.invalidateQueries({ queryKey: ['repair-jobs-counts'] });
            queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
            toast.success('Payment recorded');
            onOpenChange(false);
            form.reset();
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to record payment'))
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Record Payment</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(mutation.mutate)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="entity_type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Transaction Type</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="customer">Payment Received (In)</SelectItem>
                                            <SelectItem value="supplier">Payment Paid (Out)</SelectItem>
                                            <SelectItem value="expense">Business Expense (Out)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="entity_id"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{entityType === 'customer' ? 'Customer' : entityType === 'supplier' ? 'Supplier' : 'Category'}</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder={`Select ${entityType === 'expense' ? 'category' : entityType}`} />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {entities.map(e => (
                                                <SelectItem key={e.id} value={e.id}>
                                                    {e.name}{entityType !== 'expense' && ` (Bal: ${e.outstanding_balance})`}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="amount"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Amount</FormLabel>
                                        <FormControl>
                                            <Input type="number" placeholder="0.00" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="payment_method"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Method</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="cash">Cash</SelectItem>
                                                <SelectItem value="card">Card</SelectItem>
                                                <SelectItem value="upi">UPI</SelectItem>
                                                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Notes</FormLabel>
                                    <FormControl>
                                        <Input placeholder={entityType === 'expense' ? 'e.g. August rent' : 'Optional reference...'} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <Button type="submit" className="w-full" disabled={mutation.isPending}>
                            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Record Transaction
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
