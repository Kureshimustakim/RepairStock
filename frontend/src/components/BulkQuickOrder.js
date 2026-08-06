import { useState } from 'react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Package, AlertCircle } from 'lucide-react';
import QualityBadge from './QualityBadge';

export default function BulkQuickOrder({ products, onCheckout }) {
  const [quantities, setQuantities] = useState({});
  const [selectedProducts, setSelectedProducts] = useState([]);

  const handleQuantityChange = (productId, value) => {
    const numValue = parseInt(value) || 0;
    if (numValue < 0) return;

    // Validate against available stock
    const product = products.find(p => p.id === productId);
    const maxStock = product?.current_stock || 0;
    const clampedValue = Math.min(numValue, maxStock);

    setQuantities({ ...quantities, [productId]: clampedValue });

    if (clampedValue > 0 && !selectedProducts.find(p => p.id === productId)) {
      if (product) setSelectedProducts([...selectedProducts, product]);
    } else if (clampedValue === 0) {
      setSelectedProducts(selectedProducts.filter(p => p.id !== productId));
    }
  };

  const calculateTotal = () =>
    selectedProducts.reduce((sum, product) => {
      const qty = quantities[product.id] || 0;
      const price = product.wholesale_price || product.retail_price || 0;
      return sum + qty * price;
    }, 0);

  const handleCheckout = () => {
    const items = selectedProducts
      .filter(p => (quantities[p.id] || 0) > 0)
      .map(product => ({
        product_id: product.id,
        product_name: product.name,
        quantity: quantities[product.id],
        unit_price: product.wholesale_price || product.retail_price || 0,
        total: (product.wholesale_price || product.retail_price || 0) * quantities[product.id],
      }));
    if (items.length === 0) return;
    onCheckout(items);
  };

  const totalItems = selectedProducts.reduce((sum, p) => sum + (quantities[p.id] || 0), 0);
  const totalAmount = calculateTotal();

  return (
    <div className="space-y-6">
      {/* Summary Bar */}
      {selectedProducts.length > 0 && (
        <Card className="fixed bottom-0 left-0 right-0 z-50 p-4 border-t border-indigo-200 bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.1)] rounded-none">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-gray-500 text-sm">Selected Items</p>
              <p className="text-gray-900 font-bold text-lg">{totalItems} units</p>
            </div>
            <div className="text-right">
              <p className="text-gray-500 text-sm">Total Amount</p>
              <p className="font-bold text-2xl text-indigo-600">
                ₹{totalAmount.toFixed(2)}
              </p>
            </div>
            <Button
              onClick={handleCheckout}
              className="btn-premium px-6 h-11 shrink-0"
            >
              Checkout ({selectedProducts.length})
            </Button>
          </div>
        </Card>
      )}

      {/* Bulk Order Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 ${selectedProducts.length > 0 ? 'pb-24' : ''}`}>
        {products.map((product) => {
          const qty = quantities[product.id] || 0;
          const wholesalePrice = product.wholesale_price || product.retail_price || 0;
          const stockStatus =
            product.current_stock <= product.min_stock_level
              ? 'low'
              : product.current_stock > 20
                ? 'high'
                : 'medium';
          const isLowStock = product.current_stock <= product.min_stock_level;

          return (
            <Card
              key={product.id}
              className={`card-premium p-4 hover-lift transition-all ${qty > 0 ? 'ring-2 ring-indigo-400' : ''
                } ${isLowStock ? 'border-red-300' : ''}`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-sm mb-1">{product.name}</h3>
                    <p className="text-gray-500 text-xs">{product.sku}</p>
                  </div>
                  {product.quality && <QualityBadge quality={product.quality} size="sm" />}
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Price:</span>
                    <span className="font-bold text-indigo-600">₹{wholesalePrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Stock:</span>
                    <span className={`font-semibold ${stockStatus === 'low' ? 'text-red-600' :
                      stockStatus === 'high' ? 'text-green-600' :
                        'text-amber-600'
                      }`}>
                      {stockStatus === 'high'
                        ? `${product.current_stock}`
                        : stockStatus === 'low'
                          ? `Only ${product.current_stock}`
                          : product.current_stock}
                    </span>
                  </div>
                  {isLowStock && (
                    <div className="flex items-center gap-1 text-red-600 text-xs">
                      <AlertCircle className="w-3 h-3" />
                      <span>Low Stock</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-gray-200">
                  <label className="text-xs text-gray-500 mb-1 block">Quantity</label>
                  <Input
                    type="number"
                    min="0"
                    max={product.current_stock}
                    value={qty}
                    onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                    className="h-9 text-center font-bold text-gray-900 bg-white border-gray-300"
                    placeholder="0"
                  />
                  {qty > 0 && (
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-gray-500">Subtotal:</span>
                      <span className="font-bold text-gray-900">₹{(qty * wholesalePrice).toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {products.length === 0 && (
        <Card className="card-premium p-16">
          <div className="text-center">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-semibold">No products available</p>
          </div>
        </Card>
      )}
    </div>
  );
}
