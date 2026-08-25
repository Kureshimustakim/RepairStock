import { useState } from 'react';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '../../../components/ui/alert-dialog';
import {
    Edit,
    Trash,
    AlertTriangle,
    CheckCircle2,
    XCircle,
    ImageIcon,
    History,
    Loader2
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance, buildBackendAssetUrl } from '../../../App';
import { toast } from 'sonner';

export default function ProductList({ products, viewMode, onEdit, onAdjustStock, onViewHistory, loading, onLoadMore, hasMore, loadingMore }) {
    const queryClient = useQueryClient();
    const [deleteTarget, setDeleteTarget] = useState(null);

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            await axiosInstance.delete(`/products/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            toast.success('Product deleted');
            setDeleteTarget(null);
        },
        onError: () => {
            toast.error('Failed to delete product - it may be linked to sales/orders');
        }
    });

    const getStockStatus = (product) => {
        if (product.current_stock === 0) return { color: 'text-red-500', icon: XCircle, label: 'Out of Stock' };
        if (product.current_stock <= product.min_stock_level) return { color: 'text-orange-500', icon: AlertTriangle, label: 'Low Stock' };
        return { color: 'text-green-500', icon: CheckCircle2, label: 'In Stock' };
    };

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(val);

    if (loading) {
        return <div className="text-center py-10">Loading products...</div>;
    }

    if (!products?.length) {
        return (
            <div className="text-center py-10">
                <p className="text-muted-foreground">No products found.</p>
            </div>
        )
    }

    return (
        <div className={cn(
            "grid gap-6 animate-in fade-in-50",
            viewMode === 'grid' ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "grid-cols-1"
        )}>
            {products.map((product) => {
                const { color, icon: StatusIcon, label } = getStockStatus(product);
                return (
                    <Card key={product.id} className={cn("overflow-hidden group hover:shadow-lg transition-all", viewMode === 'list' && "flex flex-row items-center p-4 gap-4")}>
                        {/* Image Section */}
                        <div className={cn(
                            "relative overflow-hidden bg-muted",
                            viewMode === 'grid' ? "aspect-square" : "w-20 h-20 rounded-lg shrink-0"
                        )}>
                            {product.image_url ? (
                                <img
                                    src={buildBackendAssetUrl(product.image_url)}
                                    alt={product.name}
                                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                    <ImageIcon className="w-8 h-8 text-muted-foreground/30" />
                                </div>
                            )}
                            {viewMode === 'grid' && (
                                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => onEdit(product)}>
                                        <Edit className="w-4 h-4" />
                                    </Button>
                                    <Button size="icon" variant="destructive" className="h-8 w-8" onClick={() => setDeleteTarget(product)}>
                                        <Trash className="w-4 h-4" />
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Content Section */}
                        <div className={cn("flex-1 min-w-0", viewMode === 'grid' ? "p-4" : "")}>
                            {viewMode === 'list' ? (
                                <div className="mb-2">
                                    <div className="flex justify-between items-start gap-3">
                                        <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                                            <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{product.category}</span>
                                            {product.quality && (
                                                <>
                                                    <span className="text-muted-foreground/40 text-xs">|</span>
                                                    <span className="text-xs font-medium text-muted-foreground">{product.quality}</span>
                                                </>
                                            )}
                                            <span className="text-muted-foreground/40 text-xs">|</span>
                                            <span className={cn(
                                                "inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap",
                                                label === 'Out of Stock' ? "bg-red-50 text-red-600" :
                                                label === 'Low Stock' ? "bg-orange-50 text-orange-600" :
                                                "bg-green-50 text-green-600"
                                            )}>
                                                <StatusIcon className="w-2.5 h-2.5" />
                                                {product.current_stock}
                                            </span>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="font-bold">{formatCurrency(product.retail_price)}</p>
                                            <p className="text-xs text-muted-foreground">Cost: {formatCurrency(product.cost_price)}</p>
                                            {product.wholesale_price != null && (
                                                <p className="text-xs text-muted-foreground">Wholesale: {formatCurrency(product.wholesale_price)}</p>
                                            )}
                                        </div>
                                    </div>
                                    <h3 className="font-bold mt-0.5" title={product.name}>{product.name}</h3>
                                    <p className="text-xs text-muted-foreground truncate">{product.sku}</p>
                                    {product.serial_number && (
                                        <p className="text-xs text-muted-foreground truncate">
                                            S/N: {product.serial_number}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap justify-between items-start gap-x-3 gap-y-1 mb-2">
                                        <div className="min-w-0">
                                            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{product.category}</p>
                                            <h3 className="font-bold truncate" title={product.name}>{product.name}</h3>
                                            {product.quality && (
                                                <p className="text-xs text-muted-foreground truncate">{product.quality}</p>
                                            )}
                                            {product.serial_number && (
                                                <p className="text-xs text-muted-foreground truncate">
                                                    S/N: {product.serial_number}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 text-sm mb-3">
                                        <StatusIcon className={cn("w-4 h-4", color)} />
                                        <span className={cn("font-medium", color)}>{label} ({product.current_stock})</span>
                                    </div>

                                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                                        <span className="font-bold text-lg">{formatCurrency(product.retail_price)}</span>
                                        <span className="text-xs text-muted-foreground">SKU: {product.sku}</span>
                                    </div>
                                </>
                            )}

                            {viewMode === 'list' && (
                                <div className="flex items-center gap-1.5 mt-3">
                                    <Button size="sm" variant="outline" onClick={() => onAdjustStock && onAdjustStock(product)}>
                                        Stock
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => onViewHistory && onViewHistory(product)}>
                                        <History className="w-4 h-4 mr-2" /> History
                                    </Button>
                                    <Button size="icon" variant="outline" className="h-9 w-9 shrink-0" onClick={() => onEdit(product)} aria-label="Edit">
                                        <Edit className="w-4 h-4" />
                                    </Button>
                                    <Button size="icon" variant="destructive" className="h-9 w-9 shrink-0" onClick={() => setDeleteTarget(product)} aria-label="Delete">
                                        <Trash className="w-4 h-4" />
                                    </Button>
                                </div>
                            )}
                        </div>
                    </Card>
                );
            })}

            {hasMore && (
                <Button variant="outline" className="col-span-full w-full gap-2" onClick={onLoadMore} disabled={loadingMore}>
                    {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />} Load More
                </Button>
            )}

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Product</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete <strong>{deleteTarget?.name}</strong>. This cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={() => deleteMutation.mutate(deleteTarget.id)}
                            disabled={deleteMutation.isPending}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
