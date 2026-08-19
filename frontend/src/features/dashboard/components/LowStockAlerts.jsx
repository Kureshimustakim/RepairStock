import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { AlertTriangle, ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function LowStockAlerts({ className, products, loading }) {
    const navigate = useNavigate();

    const reorder = (e, product) => {
        e.stopPropagation();
        navigate('/staff/purchases', {
            state: {
                autoOpen: true,
                prefillProductId: product.id,
                prefillSupplierId: product.supplier_id || null,
            },
        });
    };

    return (
        <Card
            className={`cursor-pointer transition-shadow hover:shadow-md ${className || ''}`}
            onClick={() => navigate('/staff/inventory')}
        >
            <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    Low Stock Alerts
                </CardTitle>
                <CardDescription>
                    Products running low on inventory.
                </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
                <div className="space-y-2">
                    {loading ? (
                        <p className="text-sm text-muted-foreground">Checking inventory...</p>
                    ) : products?.length === 0 ? (
                        <p className="text-sm text-muted-foreground">All products are well stocked.</p>
                    ) : (
                        products?.slice(0, 5).map((product, i) => (
                            <div key={i} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white/90">
                                <div className="space-y-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">{product.name}</p>
                                    <p className="text-xs text-slate-500 truncate">SKU: {product.sku}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <p className="text-sm font-bold text-rose-600">
                                        {product.current_stock} left <span className="font-normal text-slate-400">· min {product.min_stock_level}</span>
                                    </p>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 gap-1 px-2 text-xs"
                                        onClick={(e) => reorder(e, product)}
                                        title="Start a purchase to restock this product"
                                    >
                                        <ShoppingCart className="w-3 h-3" /> Reorder
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
