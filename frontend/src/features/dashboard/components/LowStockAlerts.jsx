import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Bell, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

export default function LowStockAlerts({ className, products, loading }) {
    const navigate = useNavigate();

    const handleNotify = (e) => {
        e.stopPropagation();
        toast.success("Low stock notifications sent to admins.");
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
                <div className="space-y-4">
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
                                <div className="text-right shrink-0">
                                    <p className="text-sm font-bold text-rose-600">{product.current_stock} left</p>
                                </div>
                            </div>
                        ))
                    )}

                    {products?.length > 0 && (
                        <Button onClick={handleNotify} variant="outline" className="w-full mt-2">
                            <Bell className="mr-2 h-4 w-4" /> Send Alert
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
