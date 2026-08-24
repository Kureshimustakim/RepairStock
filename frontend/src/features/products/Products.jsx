import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { saveToDownloads } from '../../utils/saveFile';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Search, Grid, List, Download, Upload, SlidersHorizontal, Package, ShoppingBag, AlertTriangle, XCircle } from 'lucide-react';
import StatTile from '../../components/StatTile';
import ProductList from './components/ProductList';
import ProductDialog from './components/ProductDialog';
import StockAdjustDialog from './components/StockAdjustDialog';
import ProductHistoryDialog from './components/ProductHistoryDialog';
import BulkImportDialog from './components/BulkImportDialog';
import { toast } from 'sonner';

export default function Products() {
    const location = useLocation();
    const navigate = useNavigate();
    const [viewMode, setViewMode] = useState('list');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [stockFilter, setStockFilter] = useState('all');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [adjustProduct, setAdjustProduct] = useState(null);
    const [historyProduct, setHistoryProduct] = useState(null);
    const [importOpen, setImportOpen] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);

    const { data: products = [], isLoading } = useQuery({
        queryKey: ['products'],
        queryFn: async () => {
            const res = await axiosInstance.get('/products');
            return res.data;
        }
    });

    const { data: suppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: async () => (await axiosInstance.get('/suppliers')).data
    });
    const supplierNameById = Object.fromEntries(suppliers.map(s => [s.id, s.name]));

    // Derived state for filtering
    const filteredProducts = products.filter(product => {
        const query = searchQuery.toLowerCase();
        const matchesSearch = (product.name || '').toLowerCase().includes(query) ||
            (product.sku || '').toLowerCase().includes(query) ||
            (product.serial_number || '').toLowerCase().includes(query) ||
            (product.barcode || '').toLowerCase().includes(query);
        const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
        const matchesStock = stockFilter === 'all' ||
            (stockFilter === 'low' && product.current_stock <= product.min_stock_level) ||
            (stockFilter === 'out' && product.current_stock === 0);

        return matchesSearch && matchesCategory && matchesStock;
    });

    const categories = [...new Set(products.map(p => p.category))];

    const inventoryStats = {
        totalValue: products.reduce((sum, p) => sum + (p.cost_price || 0) * (p.current_stock || 0), 0),
        inStock: products.filter(p => p.current_stock > p.min_stock_level).length,
        lowStock: products.filter(p => p.current_stock > 0 && p.current_stock <= p.min_stock_level).length,
        outOfStock: products.filter(p => p.current_stock === 0).length,
    };

    const handleEdit = (product) => {
        setEditingProduct(product);
        setDialogOpen(true);
    };

    const handleOpenAdd = () => {
        setEditingProduct(null);
        setDialogOpen(true);
    };

    // Lets the layout's context-aware FAB open this dialog without navigating
    useEffect(() => {
        const handler = () => handleOpenAdd();
        window.addEventListener('repairstock:add-product', handler);
        return () => window.removeEventListener('repairstock:add-product', handler);
    }, []);

    // Lets Dashboard's Quick Actions jump straight into the Add dialog when
    // navigating here from a different page (a same-page window event would
    // miss the listener above, since it isn't mounted yet during navigation).
    useEffect(() => {
        if (location.state?.autoOpen) {
            handleOpenAdd();
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const csvEscape = (val) => {
        const str = val === null || val === undefined ? '' : String(val);
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const handleExport = async () => {
        const csvContent = [
            ['Name', 'SKU', 'Category', 'Quality', 'Cost Price', 'Retail Price', 'Wholesale Price', 'Stock', 'Min Stock Level', 'Supplier Name', 'Serial Number', 'Barcode', 'Description'],
            ...filteredProducts.map(p => [
                p.name, p.sku, p.category, p.quality, p.cost_price, p.retail_price,
                p.wholesale_price, p.current_stock, p.min_stock_level,
                supplierNameById[p.supplier_id] || '', p.serial_number, p.barcode, p.description
            ])
        ].map(row => row.map(csvEscape).join(',')).join('\n');

        // A plain <a download> click is silently a no-op in Android's WebView
        // (unlike a desktop browser) -- save straight into the device's
        // Downloads folder via the native SaveFile plugin instead.
        if (Capacitor.isNativePlatform()) {
            try {
                const fileName = `products_export_${Date.now()}.csv`;
                const path = await saveToDownloads(fileName, csvContent, 'text/csv');
                toast.success(`Saved to ${path}`);
            } catch (err) {
                toast.error('Failed to save CSV');
            }
            return;
        }

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'products_export.csv';
        a.click();
        toast.success("Products exported successfully");
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Products</h1>
                <p className="text-muted-foreground">Manage your inventory and stock levels</p>
            </div>

            <div className="grid grid-cols-4 gap-2">
                <StatTile compact label="Total Value" value={`₹${inventoryStats.totalValue.toLocaleString('en-IN')}`} caption="Cost Price" icon={Package} color="indigo" />
                <StatTile compact label="In Stock" value={inventoryStats.inStock} caption="Items" icon={ShoppingBag} color="green" />
                <StatTile compact label="Low Stock" value={inventoryStats.lowStock} caption="Items" icon={AlertTriangle} color="amber" />
                <StatTile compact label="Out of Stock" value={inventoryStats.outOfStock} caption="Items" icon={XCircle} color="red" />
            </div>

            <div className="bg-card p-4 rounded-lg border space-y-3">
                <div className="flex gap-2 items-center">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            placeholder="Search products..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setFiltersOpen(v => !v)}
                        className={filtersOpen ? "bg-accent" : ""}
                        aria-label="Toggle filters and view options"
                    >
                        <SlidersHorizontal className="w-4 h-4" />
                    </Button>
                </div>

                {filtersOpen && (
                    <div className="space-y-3 pt-3 border-t">
                        <div className="grid grid-cols-2 gap-3">
                            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Category" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Categories</SelectItem>
                                    {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Select value={stockFilter} onValueChange={setStockFilter}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Stock Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Stock</SelectItem>
                                    <SelectItem value="low">Low Stock</SelectItem>
                                    <SelectItem value="out">Out of Stock</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" size="icon" onClick={() => setViewMode('grid')} className={viewMode === 'grid' ? "bg-accent" : ""}>
                                <Grid className="w-4 h-4" />
                            </Button>
                            <Button variant="outline" size="icon" onClick={() => setViewMode('list')} className={viewMode === 'list' ? "bg-accent" : ""}>
                                <List className="w-4 h-4" />
                            </Button>
                            <Button variant="outline" size="icon" onClick={handleExport}>
                                <Download className="w-4 h-4" />
                            </Button>
                            <Button variant="outline" size="icon" onClick={() => setImportOpen(true)}>
                                <Upload className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            <ProductList
                products={filteredProducts}
                viewMode={viewMode}
                loading={isLoading}
                onEdit={handleEdit}
                onAdjustStock={(product) => setAdjustProduct(product)}
                onViewHistory={(product) => setHistoryProduct(product)}
            />

            <ProductDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                product={editingProduct}
            />

            <StockAdjustDialog
                open={!!adjustProduct}
                onOpenChange={(open) => { if (!open) setAdjustProduct(null); }}
                product={adjustProduct}
            />

            <BulkImportDialog open={importOpen} onOpenChange={setImportOpen} />

            <ProductHistoryDialog
                open={!!historyProduct}
                onOpenChange={(open) => { if (!open) setHistoryProduct(null); }}
                product={historyProduct}
            />
        </div>
    );
}
