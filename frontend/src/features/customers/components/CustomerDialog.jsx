import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../../utils/errors';
import { axiosInstance } from '../../../App';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const customerSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    phone: z.string().min(10, 'Phone number must be at least 10 digits'),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().optional(),
    customer_type: z.enum(['walk_in', 'retailer']),
    credit_limit: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
});

export default function CustomerDialog({ open, onOpenChange, customer, defaultType = 'walk_in' }) {
    const queryClient = useQueryClient();
    const isEditing = !!customer;

    const form = useForm({
        resolver: zodResolver(customerSchema),
        defaultValues: {
            name: '',
            phone: '',
            email: '',
            address: '',
            customer_type: 'walk_in',
            credit_limit: '',
        },
    });

    useEffect(() => {
        if (customer) {
            form.reset({
                name: customer.name,
                phone: customer.phone,
                email: customer.email || '',
                address: customer.address || '',
                customer_type: customer.customer_type || 'walk_in',
                credit_limit: customer.credit_limit ?? '',
            });
        } else {
            form.reset({
                name: '',
                phone: '',
                email: '',
                address: '',
                customer_type: defaultType,
                credit_limit: '',
            });
        }
    }, [customer, form, open, defaultType]);

    const mutation = useMutation({
        mutationFn: async (values) => {
            const payload = { ...values, credit_limit: values.credit_limit === '' ? null : values.credit_limit };
            if (isEditing) {
                await axiosInstance.put(`/customers/${customer.id}`, payload);
            } else {
                await axiosInstance.post('/customers', payload);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success(isEditing ? 'Customer updated' : 'Customer created');
            onOpenChange(false);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to save customer'));
        },
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Customer' : 'Add New Customer'}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(mutation.mutate)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="customer_type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Customer Type *</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="walk_in">Walk-in Customer</SelectItem>
                                            <SelectItem value="retailer">Retailer</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="John Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="phone"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Phone *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="9876543210" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Email</FormLabel>
                                    <FormControl>
                                        <Input type="email" placeholder="john@example.com" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="address"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Address</FormLabel>
                                    <FormControl>
                                        <Input placeholder="123 Main St, City" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="credit_limit"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Credit Limit (₹)</FormLabel>
                                    <FormControl>
                                        <Input type="number" min="0" placeholder="No limit" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={mutation.isPending}>
                            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditing ? 'Update Customer' : 'Create Customer'}
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
