import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { Package, Search, ShoppingCart, Grid3x3, List } from 'lucide-react';
import BulkQuickOrder from '../components/BulkQuickOrder';

export default function RetailerProducts() {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkOrderMode, setBulkOrderMode] = useState(true); // Default to bulk order mode

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    const filtered = products.filter(
      (product) =>
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.sku.toLowerCase().includes(searchQuery.toLowerCase())
    );
    setFilteredProducts(filtered);
  }, [searchQuery, products]);

  const fetchProducts = async () => {
    try {
      const res = await axiosInstance.get('/retailer/products');
      setProducts(res.data);
    } catch (error) {
      toast.error('Failed to load products');
    }
  };

  const handleBulkCheckout = async (items) => {
    if (items.length === 0) {
      toast.error('No items selected');
      return;
    }

    try {
      const payload = {
        items: items,
        discount: 0,
        notes: 'Bulk retailer order',
      };

      await axiosInstance.post('/retailer/orders', payload);
      toast.success(`Order created with ${items.length} items! Awaiting approval.`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create order');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn" data-testid="retailer-products-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-1">
              Wholesale Products
            </h1>
            <p className="text-muted-foreground">Bulk ordering at wholesale prices</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 bg-gray-100 p-2 rounded-xl border border-gray-200">
              <Grid3x3 className={`w-5 h-5 ${bulkOrderMode ? 'text-indigo-600' : 'text-gray-400'}`} />
              <Switch
                checked={bulkOrderMode}
                onCheckedChange={setBulkOrderMode}
                className="data-[state=checked]:bg-indigo-500"
              />
              <List className={`w-5 h-5 ${!bulkOrderMode ? 'text-indigo-600' : 'text-gray-400'}`} />
            </div>
          </div>
        </div>

        <Card className="card-premium p-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              placeholder="Search products by name, category, or SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 border-0 focus-visible:ring-0 text-base"
            />
          </div>
        </Card>

        {bulkOrderMode ? (
          <BulkQuickOrder products={filteredProducts} onCheckout={handleBulkCheckout} />
        ) : (
          <div className="text-center py-16">
            <p className="text-muted-foreground">Traditional cart view coming soon</p>
            <p className="text-muted-foreground text-sm mt-2">Use Bulk Order mode for faster ordering</p>
          </div>
        )}
    </div>
  );
}
