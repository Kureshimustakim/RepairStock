import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Search } from 'lucide-react';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';

export default function RetailerOrders({ user }) {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'table'
  const [creditBalance, setCreditBalance] = useState(null);

  useEffect(() => {
    fetchOrders();
    if (user?.role === 'retailer') {
      fetchCreditBalance();
    }
  }, []);

  useEffect(() => {
    const filtered = orders
      .filter((order) =>
        order.order_id.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .filter((order) =>
        statusFilter === 'All' ? true : order.status === statusFilter
      );
    setFilteredOrders(filtered);
  }, [searchQuery, statusFilter, orders]);

  const fetchOrders = async () => {
    try {
      const endpoint = user && (user.role === 'admin' || user.role === 'staff') ? '/orders/all' : '/retailer/orders';
      const res = await axiosInstance.get(endpoint);
      setOrders(res.data);
    } catch (error) {
      toast.error('Failed to load orders');
    }
  };

  const fetchCreditBalance = async () => {
    try {
      const res = await axiosInstance.get('/retailer/credit-balance');
      setCreditBalance(res.data);
    } catch (error) {
      console.error('Failed to load credit balance');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Approved':
        return 'bg-green-100 text-green-700';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'Rejected':
        return 'bg-red-100 text-red-700';
      case 'Shipped':
        return 'bg-blue-100 text-blue-700';
      case 'Delivered':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const canConfirmDelivery = () => {
    return user && (user.role === 'admin' || user.role === 'staff');
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await axiosInstance.put(`/orders/${orderId}/status`, null, {
        params: { status: newStatus },
      });
      toast.success(`Order ${orderId} updated to ${newStatus}`);
      fetchOrders();
    } catch (error) {
      toast.error(`Failed to update order ${orderId} status`);
    }
  };

  const confirmDelivery = async (orderId) => {
    try {
      await axiosInstance.put(`/orders/${orderId}/delivered`);
      toast.success(`Order ${orderId} marked as Delivered`);
      fetchOrders();
    } catch (error) {
      toast.error(`Failed to mark order ${orderId} as Delivered`);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="retailer-orders-page">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-4xl font-bold text-gradient-primary mb-2">
            {user?.role === 'retailer' ? 'My Orders' : 'Retailer Orders'}
          </h1>
          <p className="text-gray-600 text-base font-medium">
            {user?.role === 'retailer' ? 'View your order history and status' : 'Manage all retailer orders'}
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-gray-200 bg-white text-gray-800 text-sm px-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
          >
            {['All', 'Pending', 'Approved', 'Rejected', 'Shipped', 'Delivered', 'Cancelled'].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <div className="flex rounded-lg bg-gray-100 p-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1 rounded-lg ${viewMode === 'cards' ? 'bg-white shadow' : ''}`}
            >Card</button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-lg ${viewMode === 'table' ? 'bg-white shadow' : ''}`}
            >Table</button>
          </div>
        </div>
      </div>

      {creditBalance && (
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Outstanding Balance (Credit/Khata)</p>
              <p className="text-3xl font-bold text-gradient-danger">₹{creditBalance.total_outstanding.toFixed(2)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Total Orders: {creditBalance.order_count}</p>
            </div>
          </div>
        </Card>
      )}

      <Card className="card-premium p-5 premium-surface">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            placeholder="Search orders by order ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-premium pl-12 h-12"
          />
        </div>
      </Card>

      {viewMode === 'table' ? (
        <div className="overflow-auto rounded-lg border border-gray-200 bg-white">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Order ID</th>
                <th className="px-4 py-3 text-left font-semibold">Retailer</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold">Total</th>
                <th className="px-4 py-3 text-left font-semibold">Due</th>
                <th className="px-4 py-3 text-left font-semibold">Created</th>
                <th className="px-4 py-3 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-3">{order.order_id}</td>
                  <td className="px-4 py-3">{order.retailer_name}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded ${getStatusColor(order.status)} text-xs font-semibold`}>{order.status}</span>
                  </td>
                  <td className="px-4 py-3">₹{order.total.toFixed(2)}</td>
                  <td className="px-4 py-3">₹{order.due_amount.toFixed(2)}</td>
                  <td className="px-4 py-3">{new Date(order.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 space-x-1">
                    {canConfirmDelivery() && order.status === 'Pending' && (
                      <Button onClick={() => updateOrderStatus(order.order_id, 'Approved')} size="sm">Approve</Button>
                    )}
                    {canConfirmDelivery() && order.status === 'Approved' && (
                      <Button onClick={() => updateOrderStatus(order.order_id, 'Shipped')} size="sm">Ship</Button>
                    )}
                    {canConfirmDelivery() && order.status === 'Shipped' && (
                      <Button onClick={() => confirmDelivery(order.order_id)} size="sm">Deliver</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <Card key={order.id} className="card-premium p-6 premium-surface hover-lift">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{order.order_id}</h3>
                  <p className="text-sm text-gray-600">
                    {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <span className={`px-3 py-1.5 text-xs font-semibold rounded-full ${getStatusColor(order.status)}`}>
                  {order.status}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                    <span>{item.product_name} × {item.quantity}</span>
                    <span className="font-semibold">₹{item.total.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div>
                  <p className="text-sm text-gray-600">Payment Status: <span className="font-semibold">{order.payment_status}</span></p>
                  {order.due_amount > 0 && (
                    <p className="text-sm text-red-600 font-semibold">Due: ₹{order.due_amount.toFixed(2)}</p>
                  )}
                  {order.shipped_at && (
                    <p className="text-sm text-blue-600">Shipped at: {new Date(order.shipped_at).toLocaleString()}</p>
                  )}
                  {order.delivered_at && (
                    <p className="text-sm text-purple-600">Delivered at: {new Date(order.delivered_at).toLocaleString()}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-2xl font-bold text-gradient-primary">₹{order.total.toFixed(2)}</p>
                </div>
              </div>
              {canConfirmDelivery() && (
                <div className="mt-3 flex justify-end space-x-2">
                  {order.status === 'Pending' && (
                    <Button onClick={() => updateOrderStatus(order.order_id, 'Approved')} className="h-10 px-4">
                      Approve Order
                    </Button>
                  )}
                  {order.status === 'Approved' && (
                    <Button onClick={() => updateOrderStatus(order.order_id, 'Shipped')} className="h-10 px-4">
                      Mark Shipped
                    </Button>
                  )}
                  {order.status === 'Shipped' && (
                    <Button onClick={() => confirmDelivery(order.order_id)} className="h-10 px-4">
                      Confirm Delivery
                    </Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {filteredOrders.length === 0 && (
        <Card className="card-premium p-16 premium-surface">
          <div className="text-center">
            <p className="text-gray-600 font-semibold text-lg">No orders found</p>
            <p className="text-gray-500 text-sm mt-1">Your order history will appear here</p>
          </div>
        </Card>
      )}
    </div>
  );
}
