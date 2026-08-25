import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { Package, IndianRupee } from 'lucide-react';

export default function ProductHistoryDialog({ open, onOpenChange, product }) {
    const { data: stockHistory = [] } = useQuery({
        queryKey: ['product-stock-history', product?.id],
        queryFn: async () => (await axiosInstance.get(`/products/${product.id}/stock-history`)).data,
        enabled: open && !!product,
    });

    const { data: priceHistory = [] } = useQuery({
        queryKey: ['product-price-history', product?.id],
        queryFn: async () => (await axiosInstance.get(`/products/${product.id}/price-history`)).data,
        enabled: open && !!product,
    });

    const fmt = (val) => `₹${(val ?? 0).toLocaleString('en-IN')}`;

    // Total ever brought in per brand (only counts stock-increase entries
    // that were tagged with a brand) -- not a live "remaining by brand"
    // count, since sales/repairs don't record which brand's units they used.
    const brandTotals = stockHistory.reduce((acc, h) => {
        if (h.quantity > 0 && h.brand) {
            acc[h.brand] = (acc[h.brand] || 0) + h.quantity;
        }
        return acc;
    }, {});
    const brandEntries = Object.entries(brandTotals).sort((a, b) => b[1] - a[1]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="truncate">{product?.name} — History</DialogTitle>
                </DialogHeader>

                <div className="space-y-6">
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <IndianRupee className="w-4 h-4 text-muted-foreground" />
                            <h3 className="font-bold text-sm">Price Changes</h3>
                        </div>
                        {priceHistory.length ? (
                            <div className="space-y-2 divide-y">
                                {priceHistory.map((h, i) => (
                                    <div key={i} className="pt-2 first:pt-0 text-sm">
                                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                            <span>{h.changed_by}</span>
                                            <span>{new Date(h.created_at).toLocaleString()}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                                            {h.old_cost_price !== h.new_cost_price && (
                                                <span>Cost: {fmt(h.old_cost_price)} → <strong>{fmt(h.new_cost_price)}</strong></span>
                                            )}
                                            {h.old_retail_price !== h.new_retail_price && (
                                                <span>Retail: {fmt(h.old_retail_price)} → <strong>{fmt(h.new_retail_price)}</strong></span>
                                            )}
                                            {h.old_wholesale_price !== h.new_wholesale_price && (
                                                <span>Wholesale: {fmt(h.old_wholesale_price)} → <strong>{fmt(h.new_wholesale_price)}</strong></span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">No price changes recorded</p>
                        )}
                    </div>

                    {brandEntries.length > 0 && (
                        <div>
                            <h3 className="font-bold text-sm mb-2">By Brand (total ever purchased)</h3>
                            <div className="flex flex-wrap gap-1.5">
                                {brandEntries.map(([brand, qty]) => (
                                    <span key={brand} className="text-xs font-semibold bg-muted px-2 py-1 rounded-full">
                                        {brand} — {qty}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Package className="w-4 h-4 text-muted-foreground" />
                            <h3 className="font-bold text-sm">Stock Adjustments</h3>
                        </div>
                        {stockHistory.length ? (
                            <div className="space-y-2 divide-y">
                                {stockHistory.map((h, i) => (
                                    <div key={i} className="pt-2 first:pt-0 text-sm flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="font-medium">
                                                {h.reason}
                                                {h.brand ? <span className="text-muted-foreground"> · {h.brand}</span> : null}
                                                {h.notes ? <span className="text-muted-foreground"> — {h.notes}</span> : null}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {h.created_by} · {new Date(h.created_at).toLocaleString()}
                                            </p>
                                        </div>
                                        <span className={`font-semibold shrink-0 ${h.quantity >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                            {h.quantity >= 0 ? '+' : ''}{h.quantity}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">No stock adjustments recorded</p>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
