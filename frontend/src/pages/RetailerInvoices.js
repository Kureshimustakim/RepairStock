import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';
import { FileText, Search, Printer, Download } from 'lucide-react';

export default function RetailerInvoices() {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    const q = searchQuery.toLowerCase();
    setFilteredOrders(
      orders.filter((o) =>
        (o.order_id || '').toLowerCase().includes(q)
      )
    );
  }, [searchQuery, orders]);

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const fetchOrders = async () => {
    try {
      const res = await axiosInstance.get('/retailer/orders');
      // Only show orders that have been approved / delivered (invoice-worthy)
      const invoiceable = res.data.filter((o) =>
        ['Approved', 'Delivered', 'Completed'].includes(o.status)
      );
      setOrders(invoiceable);
      setFilteredOrders(invoiceable);
    } catch {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = (order) => {
    const win = window.open('', '_blank');
    const safeOrderId = escapeHtml(order.order_id || 'N/A');
    const safeStatus = escapeHtml(order.status || 'Unknown');
    const safePaymentStatus = escapeHtml(order.payment_status || 'Unpaid');
    const safeDate = escapeHtml(
      order.created_at ? new Date(order.created_at).toLocaleDateString() : '-'
    );
    const itemRows = (order.items || []).map((item) => `
            <tr>
              <td>${escapeHtml(item.product_name || '-')}</td>
              <td>${escapeHtml(item.quantity ?? '-')}</td>
              <td>₹${Number(item.unit_price ?? 0).toFixed(2)}</td>
              <td>₹${Number(item.total ?? 0).toFixed(2)}</td>
            </tr>
          `).join('');
    win.document.write(`
      <html><head><title>Invoice ${safeOrderId}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #111; }
        h1 { font-size: 22px; margin-bottom: 4px; }
        .meta { color: #555; font-size: 13px; margin-bottom: 24px; }
        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; border-bottom: 2px solid #ccc; padding: 8px 4px; font-size: 13px; }
        td { padding: 8px 4px; border-bottom: 1px solid #eee; font-size: 13px; }
        .total { font-size: 16px; font-weight: bold; margin-top: 20px; text-align: right; }
        .footer { margin-top: 40px; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 16px; }
      </style></head><body>
      <h1>Invoice — ${safeOrderId}</h1>
      <div class="meta">Date: ${safeDate} &nbsp;|&nbsp; Status: ${safeStatus} &nbsp;|&nbsp; Payment: ${safePaymentStatus}</div>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>
      <div class="total">Total: ₹${Number(order.total ?? 0).toFixed(2)}</div>
      <div class="footer">RepairStock &nbsp;|&nbsp; Thank you for your business!</div>
      </body></html>
    `);
    win.document.close();
    win.print();
  };

  const getPaymentBadge = (status) => {
    if (status === 'Paid') return 'bg-green-100 text-green-700';
    if (status === 'Partial') return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-1">Invoices</h1>
        <p className="text-neutral-500 text-sm">Approved and completed orders with invoice details</p>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <Input
          placeholder="Search by order ID…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="text-center py-12 text-neutral-400">Loading invoices…</div>
      ) : filteredOrders.length === 0 ? (
        <Card className="p-12 text-center">
          <FileText className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500 font-medium">No invoices found</p>
          <p className="text-neutral-400 text-sm mt-1">Invoices appear once orders are approved or delivered.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <Card key={order.order_id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:shadow-md transition-shadow">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                  <span className="font-semibold text-neutral-900">{order.order_id}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getPaymentBadge(order.payment_status)}`}>
                    {order.payment_status ?? 'Unpaid'}
                  </span>
                </div>
                <div className="text-sm text-neutral-500 ml-8">
                  {new Date(order.created_at).toLocaleDateString()} &nbsp;·&nbsp;
                  {order.items?.length ?? 0} item(s) &nbsp;·&nbsp;
                  <span className="font-semibold text-neutral-700">₹{order.total?.toFixed(2) ?? '—'}</span>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePrint(order)}
                className="flex items-center gap-2 text-indigo-600 border-indigo-200 hover:bg-indigo-50 flex-shrink-0"
              >
                <Printer className="w-4 h-4" />
                Print Invoice
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
