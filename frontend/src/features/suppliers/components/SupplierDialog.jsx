import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const supplierSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    phone: z.string().min(10, 'Phone number must be at least 10 digits'),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().optional(),
});

export default function SupplierDialog({ open, onOpenChange, supplier }) {
    const queryClient = useQueryClient();
    const isEditing = !!supplier;

    const form = useForm({
        resolver: zodResolver(supplierSchema),
        defaultValues: {
            name: '',
            phone: '',
            email: '',
            address: '',
        },
    });

    useEffect(() => {
        if (supplier) {
            form.reset({
                name: supplier.name,
                phone: supplier.phone,
                email: supplier.email || '',
                address: supplier.address || '',
            });
        } else {
            form.reset({
                name: '',
                phone: '',
                email: '',
                address: '',
            });
        }
    }, [supplier, form, open]);

    const mutation = useMutation({
        mutationFn: async (values) => {
            if (isEditing) {
                await axiosInstance.put(`/suppliers/${supplier.id}`, values);
            } else {
                await axiosInstance.post('/suppliers', values);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success(isEditing ? 'Supplier updated' : 'Supplier created');
            onOpenChange(false);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to save supplier'));
        },
    });

    const onSubmit = (values) => {
        mutation.mutate(values);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Supplier' : 'Add New Supplier'}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Tech Supplies Co" {...field} />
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
                                        <Input type="email" placeholder="contact@supplier.com" {...field} />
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
                                        <Input placeholder="Warehouse 4, Ind. Area" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={mutation.isPending}>
                            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditing ? 'Update Supplier' : 'Create Supplier'}
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
