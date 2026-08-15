import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import {
    TrendingUp,
    BarChart3,
    Users,
    Package,
    Wrench,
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
        },
        {
            title: "Repair Revenue (Month)",
            value: stats?.total_repair_revenue_month || 0,
            icon: Wrench,
            type: 'currency',
            color: 'cyan',
        }
    ];

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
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

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                {dashboardStats.map((stat, i) => (
                    <StatCard key={i} {...stat} loading={statsLoading} />
                ))}
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-7">
                <RecentSales className="col-span-1 lg:col-span-4" sales={recentSales} loading={salesLoading} />
                <LowStockAlerts className="col-span-1 lg:col-span-3" products={lowStock} loading={lowStockLoading} />
            </div>

            <QuickActions />
        </div>
    );
}
