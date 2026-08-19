import { useEffect, useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import ImageUpload from '../../../components/ImageUpload';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2, Package } from 'lucide-react';

const repairSchema = z.object({
    customer_name: z.string().min(1, 'Customer name is required'),
    customer_phone: z.string().min(10, 'Valid phone number is required'),
    customer_email: z.string().email().optional().or(z.literal('')),
    customer_id: z.string().optional(),
    device_model: z.string().min(1, 'Device model is required'),
    imei: z.string().optional(),
    image_url: z.string().optional(),
    is_urgent: z.boolean().optional().default(false),
    problem: z.string().min(1, 'Problem description is required'),
    cost_estimate: z.coerce.number().min(0, 'Estimate must be positive'),
    actual_cost: z.coerce.number().min(0).optional(),
    notes: z.string().optional(),
    status: z.enum(['Pending', 'In Progress', 'Ready for Pickup', 'Completed', 'Cancelled']).default('Pending'),
    payment_status: z.enum(['Unpaid', 'Paid']).default('Unpaid'),
});

export default function RepairDialog({ open, onOpenChange, jobToEdit }) {
    const queryClient = useQueryClient();
    const [parts, setParts] = useState([]);
    const [customerSearch, setCustomerSearch] = useState('');
    const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);

    // Shares the same query key ('customers'/'products') the rest of the app
    // uses, so this dialog's cache gets invalidated (and shows newly added
    // customers/products) whenever any other screen adds or edits one --
    // a separate key here would go stale and silently hide new entries.
    const { data: customers = [] } = useQuery({
        queryKey: ['customers'],
        queryFn: async () => (await axiosInstance.get('/customers')).data,
        enabled: open,
    });

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: async () => (await axiosInstance.get('/products')).data,
        enabled: open,
    });

    const filteredCustomers = customerSearch.length >= 2
        ? customers.filter(c =>
            (c.name || '').toLowerCase().includes(customerSearch.toLowerCase()) ||
            (c.phone || '').includes(customerSearch)
          ).slice(0, 6)
        : [];

    const form = useForm({
        resolver: zodResolver(repairSchema),
        defaultValues: {
            customer_name: '', customer_phone: '', customer_email: '',
            customer_id: '', device_model: '', imei: '', image_url: '', is_urgent: false, problem: '',
            cost_estimate: '', actual_cost: '', notes: '',
            status: 'Pending', payment_status: 'Unpaid',
        }
    });

    useEffect(() => {
        if (jobToEdit) {
            form.reset({
                customer_name: jobToEdit.customer_name,
                customer_phone: jobToEdit.customer_phone,
                customer_email: jobToEdit.customer_email || '',
                customer_id: jobToEdit.customer_id || '',
                device_model: jobToEdit.device_model,
                imei: jobToEdit.imei || '',
                image_url: jobToEdit.image_url || '',
                is_urgent: jobToEdit.is_urgent || false,
                problem: jobToEdit.problem,
                cost_estimate: jobToEdit.cost_estimate || 0,
                actual_cost: jobToEdit.actual_cost || '',
                notes: jobToEdit.notes || '',
                status: jobToEdit.status,
                payment_status: jobToEdit.payment_status || 'Unpaid',
            });
            setParts(jobToEdit.parts_used || []);
            setCustomerSearch(jobToEdit.customer_name || '');
        } else {
            form.reset({
                customer_name: '', customer_phone: '', customer_email: '',
                customer_id: '', device_model: '', imei: '', image_url: '', is_urgent: false, problem: '',
                cost_estimate: '', actual_cost: '', notes: '',
                status: 'Pending', payment_status: 'Unpaid',
            });
            setParts([]);
            setCustomerSearch('');
        }
    }, [jobToEdit, form]);

    const selectCustomer = (c) => {
        form.setValue('customer_name', c.name);
        form.setValue('customer_phone', c.phone);
        form.setValue('customer_email', c.email || '');
        form.setValue('customer_id', c.id);
        setCustomerSearch(c.name);
        setShowCustomerSuggestions(false);
    };

    const addPart = () => {
        setParts(prev => [...prev, { product_id: '', product_name: '', quantity: 1, unit_price: 0 }]);
    };

    const removePart = (idx) => {
        setParts(prev => prev.filter((_, i) => i !== idx));
    };

    const updatePart = (idx, field, value) => {
        setParts(prev => {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], [field]: value };
            if (field === 'product_id') {
                const product = products.find(p => p.id === value);
                if (product) {
                    updated[idx].product_name = product.name;
                    updated[idx].unit_price = product.retail_price || 0;
                }
            }
            return updated;
        });
    };

    const mutation = useMutation({
        mutationFn: async (values) => {
            const payload = { ...values, parts_used: parts };
            if (jobToEdit) {
                await axiosInstance.put(`/repair-jobs/${jobToEdit.job_id}`, payload);
            } else {
                await axiosInstance.post('/repair-jobs', payload);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['repair-jobs'] });
            toast.success(jobToEdit ? 'Repair job updated' : 'Repair job created');
            onOpenChange(false);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Operation failed'))
    });

    const statusOptions = ['Pending', 'In Progress', 'Ready for Pickup', 'Completed', 'Cancelled'];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{jobToEdit ? 'Update Repair Job' : 'New Repair Job'}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(mutation.mutate)} className="space-y-5">

                        {/* Customer + Device */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            {/* Customer */}
                            <div className="space-y-4 border p-4 rounded-lg bg-muted/20">
                                <h4 className="font-semibold text-sm">Customer Details</h4>

                                {/* Customer search */}
                                <div className="relative">
                                    <label className="text-sm font-medium mb-1 block">Search Existing Customer</label>
                                    <Input
                                        placeholder="Type name or phone…"
                                        value={customerSearch}
                                        onChange={(e) => {
                                            setCustomerSearch(e.target.value);
                                            setShowCustomerSuggestions(true);
                                            // Clear linked id if user is typing freely
                                            form.setValue('customer_id', '');
                                        }}
                                        onFocus={() => setShowCustomerSuggestions(true)}
                                        onBlur={() => setTimeout(() => setShowCustomerSuggestions(false), 150)}
                                    />
                                    {showCustomerSuggestions && filteredCustomers.length > 0 && (
                                        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg overflow-hidden">
                                            {filteredCustomers.map(c => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onMouseDown={() => selectCustomer(c)}
                                                    className="w-full text-left px-3 py-2 hover:bg-neutral-50 text-sm border-b border-neutral-100 last:border-0"
                                                >
                                                    <p className="font-medium text-neutral-900">{c.name}</p>
                                                    <p className="text-xs text-neutral-500">{c.phone}</p>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <FormField control={form.control} name="customer_name" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Name *</FormLabel>
                                        <FormControl><Input {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="customer_phone" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Phone *</FormLabel>
                                        <FormControl><Input {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="customer_email" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Email</FormLabel>
                                        <FormControl><Input type="email" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                            </div>

                            {/* Device */}
                            <div className="space-y-4 border p-4 rounded-lg bg-muted/20">
                                <h4 className="font-semibold text-sm">Device & Costing</h4>
                                <FormField control={form.control} name="device_model" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Model *</FormLabel>
                                        <FormControl><Input {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="imei" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>IMEI / Serial</FormLabel>
                                        <FormControl><Input {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="cost_estimate" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Est. Cost (₹) *</FormLabel>
                                        <FormControl><Input type="number" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                {jobToEdit && (
                                    <FormField control={form.control} name="actual_cost" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Actual Cost (₹)</FormLabel>
                                            <FormControl><Input type="number" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )} />
                                )}
                            </div>
                        </div>

                        {/* Device Photo */}
                        <FormField control={form.control} name="image_url" render={({ field }) => (
                            <FormItem className="border p-4 rounded-lg bg-muted/20">
                                <FormLabel>Device Photo</FormLabel>
                                <FormControl>
                                    <ImageUpload value={field.value} onChange={field.onChange} onRemove={() => field.onChange('')} label="Device Photo" alt="Device" />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />

                        {/* Problem + Notes */}
                        <FormField control={form.control} name="problem" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Problem Description *</FormLabel>
                                <FormControl><Textarea {...field} className="min-h-[70px]" /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="notes" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Internal Notes</FormLabel>
                                <FormControl><Textarea {...field} className="min-h-[55px]" /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />

                        {/* Parts used */}
                        <div className="border rounded-lg p-4 space-y-3 bg-muted/10">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Package className="w-4 h-4 text-muted-foreground" />
                                    <h4 className="font-semibold text-sm">Parts Used</h4>
                                    <span className="text-xs text-muted-foreground">(deducted from inventory)</span>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={addPart} className="gap-1">
                                    <Plus className="w-3 h-3" /> Add Part
                                </Button>
                            </div>
                            {parts.length === 0 && (
                                <p className="text-xs text-muted-foreground text-center py-2">No parts added</p>
                            )}
                            {parts.map((part, idx) => (
                                <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
                                    <div className="col-span-2 sm:col-span-5">
                                        <Select value={part.product_id} onValueChange={(value) => updatePart(idx, 'product_id', value)}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select part…" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {products.map(p => (
                                                    <SelectItem key={p.id} value={p.id}>
                                                        {p.name}{p.quality ? ` (${p.quality})` : ''} — ₹{p.retail_price} · {p.current_stock} in stock
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="col-span-1 sm:col-span-2">
                                        <Input
                                            type="number" min="1"
                                            value={part.quantity}
                                            onChange={(e) => updatePart(idx, 'quantity', parseInt(e.target.value) || 1)}
                                            placeholder="Qty"
                                        />
                                    </div>
                                    <div className="col-span-1 sm:col-span-3">
                                        <Input
                                            type="number" min="0"
                                            value={part.unit_price}
                                            onChange={(e) => updatePart(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                                            placeholder="Price ₹"
                                        />
                                    </div>
                                    <div className="col-span-2 sm:col-span-2 flex justify-end">
                                        <Button type="button" variant="ghost" size="icon" onClick={() => removePart(idx)} className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            {parts.length > 0 && (
                                <p className="text-xs text-right text-muted-foreground">
                                    Parts total: ₹{parts.reduce((sum, p) => sum + (p.quantity * p.unit_price), 0).toFixed(2)}
                                </p>
                            )}
                        </div>

                        {/* Urgent */}
                        <FormField control={form.control} name="is_urgent" render={({ field }) => (
                            <FormItem className="flex items-center justify-between space-y-0 rounded-lg border p-3 bg-red-50/50 border-red-200">
                                <FormLabel>Mark as Urgent / Priority</FormLabel>
                                <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                            </FormItem>
                        )} />

                        {/* Status + Payment */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <FormField control={form.control} name="status" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Status</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select status" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {statusOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="payment_status" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Payment</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select payment status" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="Unpaid">Unpaid</SelectItem>
                                            <SelectItem value="Paid">Paid</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        </div>

                        <Button type="submit" className="w-full btn-premium" disabled={mutation.isPending}>
                            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            {jobToEdit ? 'Update Job' : 'Create Job'}
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
