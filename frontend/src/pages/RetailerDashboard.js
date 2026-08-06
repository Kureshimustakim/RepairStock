import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import {
  Package,
  ShoppingCart,
  TrendingUp,
  IndianRupee,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

export default function RetailerDashboard({ user }) {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [ordersRes, balanceRes] = await Promise.all([
        axiosInstance.get('/retailer/orders'),
        axiosInstance.get('/retailer/credit-balance'),
      ]);
      setAllOrders(ordersRes.data);
      setRecentOrders(ordersRes.data.slice(0, 5));
      setStats(balanceRes.data);
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mb-4"></div>
          <p className="text-gray-600 font-semibold text-lg">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const pendingOrders = allOrders.filter(o => o.status === 'Pending').length;
  const approvedOrders = allOrders.filter(o => o.status === 'Approved').length;

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="retailer-dashboard">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Retailer Dashboard
        </h1>
        <p className="text-gray-600 text-base font-medium">Welcome, {user?.full_name}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="p-6 gradient-primary text-white border-0 shadow-glow hover-lift rounded-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white/90 mb-2 uppercase tracking-wider">
                Outstanding Balance
              </p>
              <p className="text-3xl font-bold text-white">
                ₹{stats?.total_outstanding?.toFixed(2) || '0.00'}
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <CreditCard className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="p-6 gradient-secondary text-white border-0 shadow-glow hover-lift rounded-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white/90 mb-2 uppercase tracking-wider">
                Total Orders
              </p>
              <p className="text-3xl font-bold text-white">
                {stats?.order_count || 0}
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <ShoppingCart className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="p-6 gradient-warning text-white border-0 shadow-glow hover-lift rounded-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white/90 mb-2 uppercase tracking-wider">
                Pending Orders
              </p>
              <p className="text-3xl font-bold text-white">
                {pendingOrders}
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="p-6 gradient-success text-white border-0 shadow-glow hover-lift rounded-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white/90 mb-2 uppercase tracking-wider">
                Approved Orders
              </p>
              <p className="text-3xl font-bold text-white">
                {approvedOrders}
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <TrendingUp className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900">Quick Actions</h3>
          </div>
          <div className="space-y-3">
            <Link to="/retailer/products">
              <Button className="w-full justify-start space-x-2 btn-premium h-12">
                <Package className="w-5 h-5" />
                <span>Browse Products (Wholesale)</span>
              </Button>
            </Link>
            <Link to="/retailer/orders">
              <Button variant="outline" className="w-full justify-start space-x-2 h-12 border-gray-200 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50">
                <ShoppingCart className="w-5 h-5" />
                <span>View My Orders</span>
              </Button>
            </Link>
            <Link to="/retailer/orders">
              <Button variant="outline" className="w-full justify-start space-x-2 h-12 border-gray-200 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50">
                <AlertCircle className="w-5 h-5" />
                <span>Request Return (RMA)</span>
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900">Recent Orders</h3>
            <Link to="/retailer/orders" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              View All
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 mx-auto mb-4 flex items-center justify-center">
                <ShoppingCart className="w-8 h-8 text-blue-600" />
              </div>
              <p className="text-gray-600 font-medium">No orders yet</p>
              <p className="text-gray-500 text-sm mt-1">Start by browsing products</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-50 to-blue-50/50 rounded-xl border border-gray-200/50"
                >
                  <div>
                    <p className="font-bold text-gray-900">{order.order_id}</p>
                    <p className="text-sm text-gray-600">{order.items?.length || 0} item(s)</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">₹{(order.total ?? 0).toFixed(2)}</p>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${order.status === 'Approved' ? 'bg-green-100 text-green-700' :
                      order.status === 'Pending' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
