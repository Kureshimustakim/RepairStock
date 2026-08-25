import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Card } from '../../../components/ui/card';
import DatePicker from '../../../components/DatePicker';
import ProductCombobox from '../../../components/ProductCombobox';
import { Plus, X, Package, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';

export default function PurchaseDialog({ open, onOpenChange, purchase = null, prefillProductId = null, prefillSupplierId = null }) {
    const queryClient = useQueryClient();
    const isEditing = !!purchase;
    const [items, setItems] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [paidAmount, setPaidAmount] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [dueDate, setDueDate] = useState('');
    const prefilledRef = useRef(false);

    // Current Item State
    const [currentItemId, setCurrentItemId] = useState('');
    const [currentQty, setCurrentQty] = useState(1);
    const [currentPrice, setCurrentPrice] = useState('');
    const [currentBrand, setCurrentBrand] = useState('');

    // Fetch Data
    const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: async () => (await axiosInstance.get('/suppliers')).data });
    const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: async () => (await axiosInstance.get('/products')).data });

    // Pre-fill form when editing
    useEffect(() => {
        if (purchase && open) {
            setItems(purchase.items || []);
            setSelectedSupplier(purchase.supplier_id || '');
            setPaymentMethod(purchase.payment_method || 'cash');
            setPaidAmount(String(purchase.paid_amount || ''));
            setInvoiceNumber(purchase.invoice_number || '');
            setDueDate(purchase.due_date || '');
        }
    }, [purchase, open]);

    // Reset or pre-fill when dialog opens/closes
    const handleOpenChange = (isOpen) => {
        if (isOpen && purchase) {
            setItems(purchase.items || []);
            setSelectedSupplier(purchase.supplier_id || '');
            setPaymentMethod(purchase.payment_method || 'cash');
            setPaidAmount(String(purchase.paid_amount || ''));
            setInvoiceNumber(purchase.invoice_number || '');
            setDueDate(purchase.due_date || '');
        } else if (!isOpen) {
            setItems([]);
            setSelectedSupplier('');
            setPaidAmount('');
            setPaymentMethod('cash');
            setInvoiceNumber('');
            setDueDate('');
            prefilledRef.current = false;
        }
        onOpenChange(isOpen);
    };

    // Low Stock Alerts' "Reorder" shortcut: pre-fill a starting line item
    // sized to bring stock back up to the product's min_stock_level, and
    // pre-select the product's preferred supplier when it has one set.
    useEffect(() => {
        if (open && !purchase && prefillProductId && !prefilledRef.current && products.length > 0) {
            const product = products.find(p => p.id === prefillProductId);
            if (product) {
                const suggestedQty = Math.max((product.min_stock_level || 0) - (product.current_stock || 0), 1);
                const price = product.cost_price || 0;
                setItems([{
                    product_id: product.id,
                    product_name: product.name,
                    quantity: suggestedQty,
                    price,
                    total: suggestedQty * price,
                }]);
            }
            if (prefillSupplierId) {
                setSelectedSupplier(prefillSupplierId);
            }
            prefilledRef.current = true;
        }
    }, [open, purchase, prefillProductId, prefillSupplierId, products]);

    // Helpers
    const currentProduct = useMemo(() => products.find(p => p.id === currentItemId), [products, currentItemId]);

    const addItem = () => {
        if (!currentItemId || !currentQty || !currentPrice) {
            toast.error('Please fill item details');
            return;
        }
        setItems(prev => [...prev, {
            product_id: currentItemId,
            product_name: currentProduct.name,
            quantity: Number(currentQty),
            price: Number(currentPrice),
            total: Number(currentQty) * Number(currentPrice),
            brand: currentBrand || null,
        }]);
        setCurrentItemId('');
        setCurrentQty(1);
        setCurrentPrice('');
        setCurrentBrand('');
    };

    const removeItem = (index) => {
        setItems(prev => prev.filter((_, i) => i !== index));
    };

    const total = items.reduce((sum, item) => sum + item.total, 0);
    const due = total - (Number(paidAmount) || 0);

    // Mutation
    const mutation = useMutation({
        mutationFn: async (payload) => {
            if (isEditing) {
                await axiosInstance.put(`/purchases/${purchase.id}`, payload);
            } else {
                await axiosInstance.post('/purchases', payload);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            queryClient.invalidateQueries({ queryKey: ['purchases-summary'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success(isEditing ? 'Purchase updated' : 'Purchase recorded');
            handleOpenChange(false);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to save purchase'))
    });

    const handleSubmit = () => {
        if (!selectedSupplier) return toast.error('Select a supplier');
        if (items.length === 0) return toast.error('Add items to purchase');

        const supplier = suppliers.find(s => s.id === selectedSupplier);
        mutation.mutate({
            supplier_id: selectedSupplier,
            supplier_name: supplier?.name,
            items,
            subtotal: total,
            total,
            paid_amount: Number(paidAmount) || 0,
            due_amount: due,
            payment_method: paymentMethod,
            invoice_number: invoiceNumber || null,
            due_date: dueDate || null,
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Purchase' : 'Record New Purchase'}</DialogTitle>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Supplier</Label>
                            <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Supplier" />
                                </SelectTrigger>
                                <SelectContent>
                                    {suppliers.map(s => (
                                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Payment Method</Label>
                            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="cash">Cash</SelectItem>
                                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                    <SelectItem value="credit">Credit</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Invoice Number (optional)</Label>
                            <Input placeholder="e.g. INV-1042" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Due Date (optional)</Label>
                            <DatePicker value={dueDate} onChange={setDueDate} placeholder="No due date" />
                        </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-4 bg-muted/20">
                        <h4 className="font-semibold text-sm">Add Items</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                            <div className="col-span-2 sm:col-span-5">
                                <ProductCombobox
                                    products={products}
                                    value={currentItemId}
                                    onChange={(id, createdProduct) => {
                                        setCurrentItemId(id);
                                        const p = createdProduct || products.find(x => x.id === id);
                                        if (p) setCurrentPrice(p.cost_price || '');
                                    }}
                                    placeholder="Select Product"
                                />
                            </div>
                            <div className="col-span-1 sm:col-span-2">
                                <Input type="number" placeholder="Qty" value={currentQty} onChange={e => setCurrentQty(e.target.value)} />
                            </div>
                            <div className="col-span-1 sm:col-span-3">
                                <Input type="number" placeholder="Cost Price" value={currentPrice} onChange={e => setCurrentPrice(e.target.value)} />
                            </div>
                            <div className="col-span-2 sm:col-span-2">
                                <Button onClick={addItem} className="w-full" variant="secondary">Add</Button>
                            </div>
                            <div className="col-span-2 sm:col-span-5">
                                <Input placeholder="Brand (optional, e.g. Mercury)" value={currentBrand} onChange={e => setCurrentBrand(e.target.value)} />
                            </div>
                        </div>

                        {items.length > 0 && (
                            <div className="space-y-2 mt-2">
                                {items.map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-2 bg-card p-2 rounded border text-sm">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <Package className="w-4 h-4 text-primary shrink-0" />
                                            <span className="truncate">
                                                {item.product_name}
                                                {item.brand && <span className="text-muted-foreground"> ({item.brand})</span>}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-4 shrink-0">
                                            <span className="whitespace-nowrap">{item.quantity} x ₹{item.price} = <b>₹{item.total}</b></span>
                                            <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive shrink-0" onClick={() => removeItem(idx)}>
                                                <X className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:justify-end gap-4 sm:gap-8 text-sm">
                        <div className="text-right space-y-1">
                            <p className="text-muted-foreground">Total Amount</p>
                            <p className="text-xl font-bold">₹{total.toLocaleString()}</p>
                        </div>
                        <div className="space-y-1">
                            <Label>Paid Amount</Label>
                            <Input
                                type="number"
                                value={paidAmount}
                                onChange={e => setPaidAmount(e.target.value)}
                                className="w-full sm:w-32 text-right font-bold"
                            />
                        </div>
                        <div className="text-right space-y-1">
                            <p className="text-muted-foreground">Balance Due</p>
                            <p className={`text-xl font-bold ${due > 0 ? 'text-destructive' : 'text-green-600'}`}>
                                ₹{due.toLocaleString()}
                            </p>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
                        <Button onClick={handleSubmit} disabled={mutation.isPending || items.length === 0}>
                            {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            {isEditing ? 'Update Purchase' : 'Complete Purchase'}
                        </Button>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function DialogFooter({ children }) {
    return <div className="flex justify-end gap-2 mt-4">{children}</div>;
}
