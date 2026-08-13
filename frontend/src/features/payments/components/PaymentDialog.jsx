import { useState, useEffect } from 'react';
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
    entity_type: z.enum(['customer', 'supplier']),
    entity_id: z.string().min(1, 'Please select an entity'),
    amount: z.coerce.number().min(1, 'Amount must be greater than 0'),
    payment_method: z.string(),
    notes: z.string().optional(),
});

export default function PaymentDialog({ open, onOpenChange }) {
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

    useEffect(() => {
        setEntities(entityType === 'customer' ? customers : suppliers);
        form.setValue('entity_id', ''); // Reset selection when type changes
    }, [entityType, customers, suppliers, form]);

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
                                    <FormLabel>{entityType === 'customer' ? 'Customer' : 'Supplier'}</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder={`Select ${entityType}`} />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {entities.map(e => (
                                                <SelectItem key={e.id} value={e.id}>
                                                    {e.name} (Bal: {e.outstanding_balance})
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
                                        <Input placeholder="Optional reference..." {...field} />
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
