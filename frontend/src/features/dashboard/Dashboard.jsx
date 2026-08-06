import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import {
    TrendingUp,
    BarChart3,
    Users,
    Package,
    Zap,
    Clock
} from 'lucide-react';
import { axiosInstance } from '../../App';
import RecentSales from './components/RecentSales';
import LowStockAlerts from './components/LowStockAlerts';
import QuickActions from './components/QuickActions';
import StatCard from './components/StatCard';

export default function Dashboard() {
    const [lastRefreshed, setLastRefreshed] = useState(new Date());

    const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery({
        queryKey: ['dashboardStats'],
        queryFn: async () => {
            const res = await axiosInstance.get('/dashboard/stats');
            return res.data;
        }
    });

    const { data: lowStock, isLoading: lowStockLoading, refetch: refetchLowStock } = useQuery({
        queryKey: ['lowStock'],
        queryFn: async () => {
            const res = await axiosInstance.get('/products/low-stock/alert');
            return res.data || [];
        }
    });

    const { data: recentSales, isLoading: salesLoading, refetch: refetchSales } = useQuery({
        queryKey: ['recentSales'],
        queryFn: async () => {
            const res = await axiosInstance.get('/sales');
            return (res.data || []).slice(0, 5);
        }
    });

    const handleRefresh = () => {
        refetchStats();
        refetchLowStock();
        refetchSales();
        setLastRefreshed(new Date());
    };

    const dashboardStats = [
        {
            title: "Today's Sales",
            value: stats?.total_sales_today || 0,
            change: stats?.revenue_change || 0,
            icon: TrendingUp,
            type: 'currency',
            color: 'green',
        },
        {
            title: "Monthly Sales",
            value: stats?.total_sales_month || 0,
            change: stats?.profit_change || 0,
            icon: BarChart3,
            type: 'currency',
            color: 'blue',
        },
        {
            title: "Total Customers",
            value: stats?.total_customers || 0,
            change: stats?.customers_change || 0,
            icon: Users,
            type: 'number',
            color: 'purple',
        },
        {
            title: "Products",
            value: stats?.total_products || 0,
            change: stats?.products_change || 0,
            icon: Package,
            type: 'number',
            color: 'amber',
        }
    ];

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Dashboard</h1>
                    <p className="text-muted-foreground">Real-time business insights and analytics</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 px-3 py-1 bg-muted rounded-md text-sm text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        <span>Last updated: {lastRefreshed.toLocaleTimeString()}</span>
                    </div>
                    <Button onClick={handleRefresh} size="sm" className="gap-2">
                        <Zap className="w-4 h-4" /> Refresh
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {dashboardStats.map((stat, i) => (
                    <StatCard key={i} {...stat} loading={statsLoading} />
                ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <RecentSales className="col-span-4" sales={recentSales} loading={salesLoading} />
                <LowStockAlerts className="col-span-3" products={lowStock} loading={lowStockLoading} />
            </div>

            <DaySummary />

            <QuickActions />
        </div>
    );
}

function DaySummary() {
    const { data, isLoading } = useQuery({
        queryKey: ['daySummary'],
        queryFn: async () => (await axiosInstance.get('/dashboard/day-summary')).data,
    });

    const navigate = useNavigate();

    if (isLoading || !data) return null;

    const items = [
        { label: 'Sales', value: data.sales.total || 0, sub: `${data.sales.count} bills`, color: 'emerald', icon: '↑', link: '/staff/sales' },
        { label: 'Collected', value: (data.sales.collected || 0) + (data.collections.from_customers || 0), color: 'blue', icon: '↓', link: '/staff/payments' },
        { label: 'Paid Out', value: data.collections.to_suppliers || 0, color: 'rose', icon: '↑', link: '/staff/payments' },
        { label: 'Credit Given', value: data.sales.credit_given || 0, color: 'amber', icon: '⏳', link: '/staff/customers' },
        { label: 'Cash In Hand', value: data.cash_in_hand_estimate || 0, color: 'indigo', icon: '💰', link: '/staff/reports' },
    ];

    const colorMap = {
        emerald: { bg: 'bg-emerald-500', light: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
        blue: { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
        rose: { bg: 'bg-rose-500', light: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
        amber: { bg: 'bg-amber-500', light: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
        indigo: { bg: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
    };

    return (
        <Card className="card-premium premium-surface overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <h3 className="font-bold text-base text-gray-900">Today's Summary</h3>
                </div>
                <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full">{data.date}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-gray-100">
                {items.map((item) => {
                    const c = colorMap[item.color];
                    return (
                        <button
                            key={item.label}
                            onClick={() => navigate(item.link)}
                            className="px-5 py-5 text-center hover:bg-gray-50 transition-colors cursor-pointer border-0 bg-transparent"
                        >
                            <div className={`inline-flex items-center justify-center w-9 h-9 rounded-xl ${c.light} ${c.border} border mb-2`}>
                                <span className="text-sm">{item.icon}</span>
                            </div>
                            <p className={`text-xl font-bold ${c.text}`}>
                                ₹{item.value.toLocaleString('en-IN')}
                            </p>
                            <p className="text-xs font-medium text-gray-500 mt-1">{item.label}</p>
                            {item.sub && <p className="text-[10px] text-gray-400 mt-0.5">{item.sub}</p>}
                        </button>
                    );
                })}
            </div>
        </Card>
    );
}
