import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Card } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { ScrollArea } from '../../../components/ui/scroll-area';
import { Separator } from '../../../components/ui/separator';
import {
    Search,
    ShoppingCart,
    Plus,
    Minus,
    Trash2,
    CreditCard,
    User,
    Save,
    Loader2,
    AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../../lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';

export default function NewSale({ onComplete, onCancel }) {
    const queryClient = useQueryClient();
    const [cart, setCart] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState('walk-in');
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [discount, setDiscount] = useState(0);
    const [paidAmount, setPaidAmount] = useState('');

    // Fetch Products
    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: async () => (await axiosInstance.get('/products')).data
    });

    // Fetch Customers
    const { data: customers = [] } = useQuery({
        queryKey: ['customers'],
        queryFn: async () => (await axiosInstance.get('/customers')).data
    });

    // Filter products for POS grid
    const filteredProducts = useMemo(() => {
        const query = searchQuery.toLowerCase();
        return products.filter(p =>
            (p.name || '').toLowerCase().includes(query) ||
            (p.sku || '').toLowerCase().includes(query)
        );
    }, [products, searchQuery]);

    // Cart Operations
    const addToCart = (product) => {
        setCart(prev => {
            const existing = prev.find(item => item.product_id === product.id);
            if (existing) {
                if (existing.quantity >= product.current_stock) {
                    toast.error(`Only ${product.current_stock} units available`);
                    return prev;
                }
                return prev.map(item =>
                    item.product_id === product.id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }
            return [...prev, {
                product_id: product.id,
                name: product.name,
                quality: product.quality,
                price: product.retail_price,
                quantity: 1,
                max_stock: product.current_stock
            }];
        });
    };

    const updateQuantity = (productId, change) => {
        setCart(prev => prev.map(item => {
            if (item.product_id === productId) {
                const newQty = item.quantity + change;
                if (newQty > item.max_stock) {
                    toast.error("Stock limit reached");
                    return item;
                }
                return newQty > 0 ? { ...item, quantity: newQty } : item;
            }
            return item;
        }));
    };

    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(item => item.product_id !== productId));
    };

    // Calculations
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const total = Math.max(0, subtotal - discount);
    const due = Math.max(0, total - (parseFloat(paidAmount) || 0));

    // Total cost basis (COGS) for the cart, to warn if the sale (after
    // discount) would go below what the goods actually cost.
    const totalCost = useMemo(() => cart.reduce((sum, item) => {
        const product = products.find(p => p.id === item.product_id);
        return sum + (product?.cost_price || 0) * item.quantity;
    }, 0), [cart, products]);
    const isBelowCost = cart.length > 0 && total < totalCost;

    // Payment method options
    const paymentMethods = [
        { value: 'cash', label: 'Cash' },
        { value: 'card', label: 'Card' },
        { value: 'upi', label: 'UPI' },
        { value: 'debit', label: 'Debit' },
    ];

    // Submit Sale
    const mutation = useMutation({
        mutationFn: async (payload) => {
            await axiosInstance.post('/sales', payload);
        },
        onSuccess: () => {
            toast.success('Sale completed successfully!');
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            queryClient.invalidateQueries({ queryKey: ['products'] }); // Stock update
            onComplete();
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, 'Failed to complete sale'));
        }
    });

    const handleCheckout = () => {
        if (cart.length === 0) {
            return toast.error("Cart is empty");
        }

        if (isBelowCost) {
            const confirmed = window.confirm(
                `This sale totals ₹${total.toFixed(2)}, below the ₹${totalCost.toFixed(2)} cost of the items (₹${(totalCost - total).toFixed(2)} loss). Complete anyway?`
            );
            if (!confirmed) return;
        }

        const customer = customers.find(c => c.id === selectedCustomer);
        const customerType = customer?.customer_type === 'retailer' ? 'B2B' : 'B2C';

        mutation.mutate({
            customer_id: selectedCustomer === 'walk-in' ? null : selectedCustomer,
            customer_name: customer ? customer.name : 'Walk-in Customer',
            customer_type: customerType,
            items: cart.map(item => ({
                product_id: item.product_id,
                product_name: item.name,
                quantity: item.quantity,
                price: item.price,
                total: item.price * item.quantity
            })),
            subtotal,
            discount: parseFloat(discount) || 0,
            total,
            paid_amount: parseFloat(paidAmount) || 0,
            due_amount: due,
            payment_method: paymentMethod
        });
    };

    return (
        <div className="flex flex-col lg:flex-row gap-6 lg:h-[calc(100vh-140px)]">
            {/* Product Grid Area */}
            <div className="flex-1 flex flex-col gap-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                        placeholder="Search products by name or SKU..."
                        className="pl-9 h-12 text-lg"
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <ScrollArea className="flex-1 border rounded-xl bg-card p-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {filteredProducts.map(product => (
                            <Card
                                key={product.id}
                                className={cn(
                                    "cursor-pointer hover:border-primary transition-all p-4 flex flex-col gap-2 relative group overflow-hidden",
                                    product.current_stock === 0 && "opacity-50 pointer-events-none"
                                )}
                                onClick={() => addToCart(product)}
                            >
                                <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <h3 className="font-semibold line-clamp-2 leading-tight">{product.name}</h3>
                                {product.quality && (
                                    <p className="text-xs text-muted-foreground -mt-1">{product.quality}</p>
                                )}
                                <div className="mt-auto flex items-center justify-between">
                                    <p className="font-bold text-lg">₹{product.retail_price}</p>
                                    <Badge variant={product.current_stock > 5 ? "secondary" : "destructive"}>
                                        {product.current_stock} left
                                    </Badge>
                                </div>
                            </Card>
                        ))}
                        {filteredProducts.length === 0 && (
                            <div className="col-span-full text-center py-20 text-muted-foreground">
                                No products found matching "{searchQuery}"
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </div>

            {/* Cart Sidebar */}
            <Card className="w-full lg:w-[400px] flex flex-col shadow-xl border-t-4 border-t-primary">
                <div className="p-4 border-b bg-muted/20">
                    <h2 className="font-bold text-xl flex items-center gap-2">
                        <ShoppingCart className="w-5 h-5" /> Current Sale
                    </h2>
                </div>

                <ScrollArea className="flex-1 p-4">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-2 opacity-50">
                            <ShoppingCart className="w-12 h-12" />
                            <p>Cart is empty</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {cart.map(item => (
                                <div key={item.product_id} className="flex gap-3 items-start animate-in slide-in-from-left-2">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-sm line-clamp-1">{item.name}</p>
                                        {item.quality && (
                                            <p className="text-xs text-muted-foreground line-clamp-1">{item.quality}</p>
                                        )}
                                        <p className="text-xs text-muted-foreground">₹{item.price} x {item.quantity}</p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => updateQuantity(item.product_id, -1)}>
                                            <Minus className="w-3 h-3" />
                                        </Button>
                                        <span className="w-4 text-center text-sm font-bold">{item.quantity}</span>
                                        <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => updateQuantity(item.product_id, 1)}>
                                            <Plus className="w-3 h-3" />
                                        </Button>
                                    </div>
                                    <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50 shrink-0" onClick={() => removeFromCart(item.product_id)}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>

                <div className="p-4 bg-card border-t space-y-4">
                    {/* Customer Selection */}
                    <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1">
                            <User className="w-3 h-3" /> Customer
                        </label>
                        <Select value={selectedCustomer} onValueChange={setSelectedCustomer}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select Customer" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="walk-in">Walk-in Customer</SelectItem>
                                {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        {(() => {
                            const c = customers.find((x) => x.id === selectedCustomer);
                            if (!c || c.credit_limit == null) return null;
                            const overLimit = (c.outstanding_balance || 0) >= c.credit_limit;
                            const nearLimit = !overLimit && (c.outstanding_balance || 0) >= c.credit_limit * 0.9;
                            if (!overLimit && !nearLimit) return null;
                            return (
                                <p className={`text-xs font-medium ${overLimit ? 'text-red-600' : 'text-amber-600'}`}>
                                    {overLimit
                                        ? `Already over credit limit (₹${(c.outstanding_balance || 0).toLocaleString('en-IN')} / ₹${c.credit_limit.toLocaleString('en-IN')})`
                                        : `Close to credit limit (₹${(c.outstanding_balance || 0).toLocaleString('en-IN')} / ₹${c.credit_limit.toLocaleString('en-IN')})`}
                                </p>
                            );
                        })()}
                    </div>

                    {/* Calculations */}
                    <div className="space-y-2 text-sm pt-2">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>₹{subtotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Discount</span>
                            <Input
                                type="number"
                                className="w-20 h-8 text-right"
                                value={discount}
                                onChange={e => setDiscount(e.target.value)}
                            />
                        </div>
                        <Separator />
                        <div className="flex justify-between font-bold text-lg">
                            <span>Total</span>
                            <span className={isBelowCost ? 'text-amber-600' : ''}>₹{total.toFixed(2)}</span>
                        </div>
                        {isBelowCost && (
                            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>Below cost by ₹{(totalCost - total).toFixed(2)} — items cost ₹{totalCost.toFixed(2)} total.</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center">
                            <span>Paid Amount</span>
                            <Input
                                type="number"
                                className="w-24 h-9 text-right font-bold"
                                placeholder="0.00"
                                value={paidAmount}
                                onChange={e => setPaidAmount(e.target.value)}
                            />
                        </div>
                        {due > 0 && (
                            <div className="flex justify-between text-red-500 font-medium">
                                <span>Balance Due</span>
                                <span>₹{due.toFixed(2)}</span>
                            </div>
                        )}
                    </div>

                    {/* Payment Method */}
                    <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1">
                            <CreditCard className="w-3 h-3" /> Payment Method
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                            {paymentMethods.map(method => (
                                <button
                                    key={method.value}
                                    type="button"
                                    onClick={() => setPaymentMethod(method.value)}
                                    className={`py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                                        paymentMethod === method.value
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300 hover:text-indigo-600'
                                    }`}
                                >
                                    {method.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <Button variant="outline" onClick={onCancel}>
                            Cancel
                        </Button>
                        <Button onClick={handleCheckout} disabled={mutation.isPending || cart.length === 0} className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg">
                            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                            Complete Sale
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}
