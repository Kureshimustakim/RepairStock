import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { getErrorMessage } from '../utils/errors';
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
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    fetchOrders();
    if (user?.role === 'retailer') {
      fetchCreditBalance();
    }
  }, [user]);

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
      toast.error(getErrorMessage(error, `Failed to update order ${orderId}`));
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
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            {user?.role === 'retailer' ? 'My Orders' : 'Retailer Orders'}
          </h1>
          <p className="text-gray-600 text-base font-medium">
            {user?.role === 'retailer' ? 'View your order history and status' : 'Manage all retailer orders'}
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-gray-200 bg-white text-gray-800 text-sm px-3 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
          >
            {['All', 'Pending', 'Approved', 'Rejected', 'Shipped', 'Delivered', 'Cancelled'].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <div className="flex rounded-lg bg-gray-100 p-1" role="group" aria-label="View mode">
            <button
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              className={`px-3 py-1 rounded-lg ${viewMode === 'cards' ? 'bg-white shadow' : ''}`}
            >Card</button>
            <button
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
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
              <p className="text-3xl font-bold text-gradient-danger">₹{(creditBalance.total_outstanding ?? 0).toFixed(2)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Total Orders: {creditBalance.order_count}</p>
            </div>
          </div>
        </Card>
      )}

      <Card className="card-premium p-4 premium-surface">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search orders by order ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10"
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
                  <td className="px-4 py-3">₹{(order.total ?? 0).toFixed(2)}</td>
                  <td className="px-4 py-3">₹{(order.due_amount ?? 0).toFixed(2)}</td>
                  <td className="px-4 py-3">{new Date(order.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 space-x-1">
                    {canConfirmDelivery() && !order.order_id.startsWith('POS-') && order.status === 'Pending' && (
                      <Button onClick={() => updateOrderStatus(order.order_id, 'Approved')} size="sm">Approve</Button>
                    )}
                    {canConfirmDelivery() && !order.order_id.startsWith('POS-') && order.status === 'Approved' && (
                      <Button onClick={() => updateOrderStatus(order.order_id, 'Shipped')} size="sm">Ship</Button>
                    )}
                    {canConfirmDelivery() && !order.order_id.startsWith('POS-') && order.status === 'Shipped' && (
                      <Button onClick={() => confirmDelivery(order.order_id)} size="sm">Deliver</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <Card key={order.id} className="p-5 border border-gray-200 rounded-xl hover:shadow-md transition-shadow">
              {/* Header row */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-bold text-gray-900">{order.order_id}</h3>
                  <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
                <p className="text-xs text-gray-400">{new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}</p>
              </div>

              {/* Info row */}
              <div className="flex items-center justify-between text-sm mb-3">
                <p className="text-gray-600">
                  <span className="font-medium text-gray-900">{order.retailer_name}</span> · {(order.items || []).length} item(s)
                </p>
                <p className="font-bold text-gray-900 text-lg">₹{(order.total ?? 0).toFixed(2)}</p>
              </div>

              {/* Due amount */}
              {order.due_amount > 0 && (
                <div className="flex items-center justify-between py-2 px-3 bg-red-50 rounded-lg mb-3 border border-red-100">
                  <span className="text-xs font-medium text-red-600">Outstanding Due</span>
                  <span className="text-sm font-bold text-red-700">₹{(order.due_amount ?? 0).toFixed(2)}</span>
                </div>
              )}

              {/* Action buttons */}
              {canConfirmDelivery() && !order.order_id.startsWith('POS-') && (
                <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                  {order.status === 'Pending' && (
                    <>
                      <Button size="sm" onClick={() => updateOrderStatus(order.order_id, 'Approved')} className="bg-green-600 hover:bg-green-700 text-white">
                        ✓ Accept
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => updateOrderStatus(order.order_id, 'Rejected')}>
                        ✗ Reject
                      </Button>
                    </>
                  )}
                  {order.status === 'Approved' && (
                    <Button size="sm" onClick={() => updateOrderStatus(order.order_id, 'Shipped')}>
                      Ship Order
                    </Button>
                  )}
                  {order.status === 'Shipped' && (
                    <Button size="sm" onClick={() => confirmDelivery(order.order_id)}>
                      Confirm Delivery
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setSelectedOrder(order)}>
                    Details
                  </Button>
                  {order.status !== 'Pending' && order.status !== 'Rejected' && order.status !== 'Cancelled' && (
                    <Button size="sm" variant="outline" onClick={() => {
                      const printWin = window.open('', '_blank');
                      if (printWin) {
                        printWin.document.write(`<html><head><title>Invoice ${order.order_id}</title><style>body{font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #eee}th{font-size:12px;color:#666;text-transform:uppercase}.total{font-size:18px;font-weight:bold;text-align:right;margin-top:16px}</style></head><body><h1>Invoice: ${order.order_id}</h1><p>Retailer: ${order.retailer_name}</p><p>Date: ${new Date(order.created_at).toLocaleDateString('en-IN')}</p><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>${(order.items || []).map(i => `<tr><td>${i.product_name}</td><td>${i.quantity}</td><td>₹${(i.unit_price ?? 0).toFixed(2)}</td><td>₹${(i.total ?? 0).toFixed(2)}</td></tr>`).join('')}</table><p class="total">Total: ₹${(order.total ?? 0).toFixed(2)}</p><p>Payment: ${order.payment_status} | Due: ₹${(order.due_amount ?? 0).toFixed(2)}</p><hr><p style="font-size:12px;color:#888">Real Mobile Care — RepairStock</p></body></html>`);
                        printWin.document.close();
                        printWin.print();
                      }
                    }}>
                      Invoice
                    </Button>
                  )}
                </div>
              )}
              {/* Retailer view — just details */}
              {!canConfirmDelivery() && (
                <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                  <Button size="sm" variant="outline" onClick={() => setSelectedOrder(order)}>
                    Details
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {filteredOrders.length === 0 && (
        <Card className="p-16">
          <div className="text-center">
            <p className="text-gray-600 font-semibold text-lg">No orders found</p>
            <p className="text-gray-500 text-sm mt-1">Your order history will appear here</p>
          </div>
        </Card>
      )}

      {/* Order Details Dialog */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setSelectedOrder(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedOrder.order_id}</h3>
                <p className="text-sm text-gray-500">{selectedOrder.retailer_name}</p>
              </div>
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedOrder.status)}`}>
                {selectedOrder.status}
              </span>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase mb-2">Items</p>
                {(selectedOrder.items || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
                    <span>{item.product_name} × {item.quantity}</span>
                    <span className="font-semibold">₹{(item.total ?? 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Total</p>
                  <p className="font-bold text-gray-900">₹{(selectedOrder.total ?? 0).toFixed(2)}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Due</p>
                  <p className={`font-bold ${selectedOrder.due_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    ₹{(selectedOrder.due_amount ?? 0).toFixed(2)}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Payment</p>
                  <p className="font-bold text-gray-900">{selectedOrder.payment_status}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500">Created</p>
                  <p className="font-bold text-gray-900">{new Date(selectedOrder.created_at).toLocaleDateString('en-IN')}</p>
                </div>
              </div>
              {selectedOrder.shipped_at && (
                <p className="text-xs text-blue-600">Shipped: {new Date(selectedOrder.shipped_at).toLocaleString()}</p>
              )}
              {selectedOrder.delivered_at && (
                <p className="text-xs text-green-600">Delivered: {new Date(selectedOrder.delivered_at).toLocaleString()}</p>
              )}
            </div>
            <div className="p-4 border-t border-gray-100 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
