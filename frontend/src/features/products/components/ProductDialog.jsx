import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../../../components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../../utils/errors';
import { axiosInstance } from '../../../App';
import ImageUpload from '../../../components/ImageUpload';
import { generateSku } from '../utils/generateSku';
import { toast } from 'sonner';
import { Loader2, ScanLine } from 'lucide-react';
import { scanBarcode } from '../../../utils/barcodeScan';

const CATEGORIES = [
    'Screen',
    'Battery',
    'Charging Port (CC Plate)',
    'Camera',
    'Speaker',
    'Mic',
    'Back Panel',
    'Motherboard',
    'Flex Cable',
    'Other',
];

const productSchema = z.object({
    name: z.string().min(1, 'Product Name is required'),
    category: z.string().min(1, 'Category is required'),
    sku: z.string().min(1, 'SKU is required'),
    description: z.string().optional(),
    cost_price: z.coerce.number().min(0, 'Cost price must be positive'),
    retail_price: z.coerce.number().min(0, 'Retail price must be positive'),
    wholesale_price: z.coerce.number().optional(),
    quality: z.string().optional(),
    current_stock: z.coerce.number().int().min(0),
    min_stock_level: z.coerce.number().int().min(0),
    supplier_id: z.string().optional(),
    image_url: z.string().optional(),
    serial_number: z.string().optional(),
    barcode: z.string().optional(),
});

export default function ProductDialog({ open, onOpenChange, product, initialName, onCreated }) {
    const queryClient = useQueryClient();
    const isEditing = !!product;
    const skuTouchedRef = useRef(false);

    const form = useForm({
        resolver: zodResolver(productSchema),
        defaultValues: {
            name: '',
            category: '',
            sku: '',
            description: '',
            cost_price: 0,
            retail_price: 0,
            wholesale_price: 0,
            quality: '',
            current_stock: 0,
            min_stock_level: 5,
            supplier_id: '',
            image_url: '',
            serial_number: '',
            barcode: '',
        },
    });

    // Reset form when product changes
    useEffect(() => {
        if (product) {
            form.reset({
                ...product,
                supplier_id: product.supplier_id || '',
                description: product.description || '',
                wholesale_price: product.wholesale_price || 0,
                quality: product.quality || '',
                image_url: product.image_url || '',
                serial_number: product.serial_number || '',
                barcode: product.barcode || '',
            });
        } else {
            skuTouchedRef.current = false;
            form.reset({
                name: initialName || '',
                category: '',
                sku: '',
                description: '',
                cost_price: 0,
                retail_price: 0,
                wholesale_price: 0,
                quality: '',
                current_stock: 0,
                min_stock_level: 5,
                supplier_id: '',
                image_url: '',
                serial_number: '',
                barcode: '',
            });
        }
    }, [product, form, open, initialName]);

    // Auto-generate the SKU from Category + Name + Quality while adding a new
    // product, until the user manually types into the SKU field themselves.
    const watchedName = form.watch('name');
    const watchedCategory = form.watch('category');
    const watchedQuality = form.watch('quality');
    useEffect(() => {
        if (isEditing || skuTouchedRef.current) return;
        const generated = generateSku({ category: watchedCategory, name: watchedName, quality: watchedQuality });
        if (generated) {
            form.setValue('sku', generated, { shouldValidate: true });
        }
    }, [watchedName, watchedCategory, watchedQuality, isEditing, form]);

    const handleScanBarcode = async () => {
        try {
            const value = await scanBarcode();
            if (value) {
                form.setValue('barcode', value, { shouldValidate: true });
            }
        } catch (err) {
            toast.error('Barcode scan failed');
        }
    };

    // Fetch Suppliers
    const { data: suppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: async () => {
            const res = await axiosInstance.get('/suppliers');
            return res.data;
        },
        enabled: open,
    });

    // Create/Update Mutation
    const mutation = useMutation({
        mutationFn: async (values) => {
            const payload = {
                ...values,
                // Ensure numbers are numbers (handled by z.coerce but double checking payload if needed)
            };

            if (isEditing) {
                const res = await axiosInstance.put(`/products/${product.id}`, payload);
                return res.data;
            }
            const res = await axiosInstance.post('/products', payload);
            return res.data;
        },
        onSuccess: (data) => {
            if (isEditing) {
                queryClient.invalidateQueries({ queryKey: ['products'] });
            } else {
                // Injected directly so a caller (e.g. the purchase item picker's
                // "Add New Product" shortcut) can select it immediately instead
                // of waiting on invalidateQueries' background refetch to land.
                queryClient.setQueryData(['products'], (old) => (old ? [...old, data] : [data]));
                queryClient.invalidateQueries({ queryKey: ['products'] });
            }
            toast.success(isEditing ? 'Product updated' : 'Product created');
            onOpenChange(false);
            if (!isEditing) onCreated?.(data);
        },
        onError: (error) => {
            toast.error(getErrorMessage(error, 'Failed to save product'));
        },
    });

    const onSubmit = (values) => {
        mutation.mutate(values);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Product' : 'Add New Product'}</DialogTitle>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Product Name *</FormLabel>
                                        <FormControl>
                                            <Input placeholder="iPhone 13 Screen" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="category"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Category *</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value || undefined}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select category" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {CATEGORIES.map(cat => (
                                                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="sku"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>SKU *</FormLabel>
                                        <FormControl>
                                            <Input
                                                placeholder="SCR-IPH13-ORG"
                                                {...field}
                                                onChange={(e) => {
                                                    skuTouchedRef.current = true;
                                                    field.onChange(e);
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="supplier_id"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Supplier</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value || "none"}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select supplier" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="none">None</SelectItem>
                                                {suppliers.map(s => (
                                                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <FormField
                                control={form.control}
                                name="cost_price"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Cost Price (₹) *</FormLabel>
                                        <FormControl>
                                            <Input type="number" step="0.01" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="wholesale_price"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Wholesale (₹)</FormLabel>
                                        <FormControl>
                                            <Input type="number" step="0.01" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="retail_price"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Retail Price (₹) *</FormLabel>
                                        <FormControl>
                                            <Input type="number" step="0.01" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="quality"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Quality</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value || "none"}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select quality" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="none">None</SelectItem>
                                                <SelectItem value="Original">Original</SelectItem>
                                                <SelectItem value="OEM">OEM</SelectItem>
                                                <SelectItem value="AAA">AAA</SelectItem>
                                                <SelectItem value="Aftermarket">Aftermarket</SelectItem>
                                                <SelectItem value="Refurbished">Refurbished</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="serial_number"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Serial Number</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Optional" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="barcode"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Barcode</FormLabel>
                                        <FormControl>
                                            <div className="flex gap-1.5">
                                                <Input placeholder="Optional" {...field} />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    className="shrink-0"
                                                    onClick={handleScanBarcode}
                                                    aria-label="Scan barcode"
                                                    title="Scan barcode"
                                                >
                                                    <ScanLine className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="current_stock"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Current Stock *</FormLabel>
                                        <FormControl>
                                            <Input type="number" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="min_stock_level"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Low Stock Alert Level *</FormLabel>
                                        <FormControl>
                                            <Input type="number" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="image_url"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Product Image</FormLabel>
                                    <FormControl>
                                        <ImageUpload
                                            value={field.value}
                                            onChange={field.onChange}
                                            onRemove={() => field.onChange('')}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <Button type="submit" disabled={mutation.isPending} className="w-full">
                            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditing ? 'Update Product' : 'Create Product'}
                        </Button>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
