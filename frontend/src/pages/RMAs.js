import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { toast } from 'sonner';
import { Plus, Search, Package, AlertCircle, ArrowLeft } from 'lucide-react';

export default function RMAs({ user }) {
  const [rmas, setRmas] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    order_id: '',
    product_id: '',
    quantity: 1,
    reason: '',
    notes: '',
  });

  useEffect(() => {
    fetchRMAs();
    if (user?.role === 'retailer') {
      fetchProducts();
      fetchOrders();
    }
  }, [user]);

  const fetchRMAs = async () => {
    try {
      const res = await axiosInstance.get('/rmas');
      setRmas(res.data);
    } catch (error) {
      toast.error('Failed to load RMAs');
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await axiosInstance.get('/retailer/products');
      setProducts(res.data);
    } catch (error) {
      console.error('Failed to load products');
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await axiosInstance.get('/retailer/orders');
      setOrders(res.data.filter(o => o.status === 'Delivered' || o.status === 'Approved'));
    } catch (error) {
      console.error('Failed to load orders');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        quantity: parseInt(formData.quantity),
        order_id: formData.order_id || null,
      };
      await axiosInstance.post('/rmas', payload);
      toast.success('RMA request created successfully');
      setDialogOpen(false);
      resetForm();
      fetchRMAs();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create RMA');
    }
  };

  const resetForm = () => {
    setFormData({
      order_id: '',
      product_id: '',
      quantity: 1,
      reason: '',
      notes: '',
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Approved':
        return 'bg-green-100 text-green-700';
      case 'Refunded':
        return 'bg-blue-100 text-blue-700';
      case 'Returned to Supplier':
        return 'bg-purple-100 text-purple-700';
      case 'Rejected':
        return 'bg-red-100 text-red-700';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const isRetailer = user?.role === 'retailer';
  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="rmas-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-gradient-primary mb-2">
            Returns & RMA
          </h1>
          <p className="text-gray-600 text-base font-medium">
            {isRetailer ? 'Request returns for defective products' : 'Manage product returns and RMAs'}
          </p>
        </div>
        {isRetailer && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                onClick={() => {
                  resetForm();
                  setDialogOpen(true);
                }}
                className="btn-premium space-x-2 text-sm h-11 px-6 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                <span className="font-semibold">Request RMA</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-gradient-primary">Request Return (RMA)</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="order_id" className="text-gray-700 font-bold">Order ID (Optional)</Label>
                  <Select
                    value={formData.order_id}
                    onValueChange={(value) => setFormData({ ...formData, order_id: value })}
                  >
                    <SelectTrigger className="input-premium h-11">
                      <SelectValue placeholder="Select order (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No specific order</SelectItem>
                      {orders.map((order) => (
                        <SelectItem key={order.id} value={order.order_id}>
                          {order.order_id} - ₹{order.total.toFixed(2)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="product_id" className="text-gray-700 font-bold">Product *</Label>
                  <Select
                    value={formData.product_id}
                    onValueChange={(value) => setFormData({ ...formData, product_id: value })}
                    required
                  >
                    <SelectTrigger className="input-premium h-11">
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} - {product.sku}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="quantity" className="text-gray-700 font-bold">Quantity *</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      required
                      className="input-premium h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reason" className="text-gray-700 font-bold">Reason *</Label>
                    <Select
                      value={formData.reason}
                      onValueChange={(value) => setFormData({ ...formData, reason: value })}
                      required
                    >
                      <SelectTrigger className="input-premium h-11">
                        <SelectValue placeholder="Select reason" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Defective">Defective</SelectItem>
                        <SelectItem value="Wrong Item">Wrong Item</SelectItem>
                        <SelectItem value="Damaged">Damaged</SelectItem>
                        <SelectItem value="Not Working">Not Working</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes" className="text-gray-700 font-bold">Notes</Label>
                  <Input
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="input-premium h-11"
                    placeholder="Additional details about the return"
                  />
                </div>

                <div className="flex space-x-3 pt-4">
                  <Button type="submit" className="btn-premium flex-1 h-11">
                    Submit RMA Request
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDialogOpen(false);
                      resetForm();
                    }}
                    className="h-11 px-6"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rmas.map((rma) => (
          <Card key={rma.id} className="card-premium p-6 premium-surface hover-lift">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{rma.rma_id}</h3>
                <p className="text-sm text-gray-600">{rma.product_name}</p>
              </div>
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor(rma.status)}`}>
                {rma.status}
              </span>
            </div>

            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Retailer:</span>
                <span className="font-semibold">{rma.retailer_name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Quantity:</span>
                <span className="font-semibold">{rma.quantity}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Reason:</span>
                <span className="font-semibold">{rma.reason}</span>
              </div>
              {rma.refund_amount && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Refund:</span>
                  <span className="font-semibold text-green-600">₹{rma.refund_amount.toFixed(2)}</span>
                </div>
              )}
              {rma.return_to_supplier && (
                <div className="flex items-center gap-2 text-sm text-purple-600">
                  <ArrowLeft className="w-4 h-4" />
                  <span>Returned to Supplier</span>
                </div>
              )}
            </div>

            {rma.notes && (
              <div className="pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-600">{rma.notes}</p>
              </div>
            )}
          </Card>
        ))}
      </div>

      {rmas.length === 0 && (
        <Card className="card-premium p-16 premium-surface">
          <div className="text-center">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 mx-auto mb-4 flex items-center justify-center">
              <Package className="w-10 h-10 text-indigo-600" />
            </div>
            <p className="text-gray-600 font-semibold text-lg">No RMA requests found</p>
          </div>
        </Card>
      )}
    </div>
  );
}
