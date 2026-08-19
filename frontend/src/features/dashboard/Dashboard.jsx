import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    TrendingUp,
    BarChart3,
    Users,
    Package,
    Wrench,
    Settings2,
} from 'lucide-react';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import RecentSales from './components/RecentSales';
import LowStockAlerts from './components/LowStockAlerts';
import QuickActions from './components/QuickActions';
import StatCard from './components/StatCard';
import RepairStatusCard from './components/RepairStatusCard';
import RetailerDuesCard from './components/RetailerDuesCard';
import SupplierPayableCard from './components/SupplierPayableCard';
import WholesaleSalesCard from './components/WholesaleSalesCard';
import DashboardCustomizeDialog from './components/DashboardCustomizeDialog';
import { WIDGET_DEFINITIONS, WIDGET_DEFINITIONS_BY_ID } from './widgets';
import { getDashboardLayout } from '../../utils/dashboardLayout';
import PullToRefresh from '../../components/PullToRefresh';

export default function Dashboard() {
    const [customizeOpen, setCustomizeOpen] = useState(false);
    const [layout, setLayout] = useState(() => getDashboardLayout(WIDGET_DEFINITIONS.map((w) => w.id)));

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

    const handleRefresh = async () => {
        await Promise.all([refetchStats(), refetchLowStock(), refetchSales()]);
    };

    const renderers = {
        'stat-today-sales': () => (
            <StatCard
                title="Today's Sales"
                value={stats?.total_sales_today || 0}
                change={stats?.revenue_change || 0}
                icon={TrendingUp}
                type="currency"
                color="green"
                loading={statsLoading}
            />
        ),
        'stat-monthly-sales': () => (
            <StatCard
                title="Monthly Sales"
                value={stats?.total_sales_month || 0}
                change={stats?.profit_change || 0}
                icon={BarChart3}
                type="currency"
                color="blue"
                loading={statsLoading}
            />
        ),
        'stat-customers': () => (
            <StatCard
                title="Total Customers"
                value={stats?.total_customers || 0}
                change={stats?.customers_change || 0}
                icon={Users}
                type="number"
                color="purple"
                loading={statsLoading}
            />
        ),
        'stat-products': () => (
            <StatCard
                title="Products"
                value={stats?.total_products || 0}
                change={stats?.products_change || 0}
                icon={Package}
                type="number"
                color="amber"
                loading={statsLoading}
            />
        ),
        'stat-repair-revenue': () => (
            <StatCard
                title="Repair Revenue (Month)"
                value={stats?.total_repair_revenue_month || 0}
                icon={Wrench}
                type="currency"
                color="cyan"
                loading={statsLoading}
            />
        ),
        'repair-status': () => <RepairStatusCard />,
        'recent-sales': () => <RecentSales sales={recentSales} loading={salesLoading} />,
        'low-stock': () => <LowStockAlerts products={lowStock} loading={lowStockLoading} />,
        'retailer-dues': () => <RetailerDuesCard />,
        'supplier-payable': () => <SupplierPayableCard />,
        'wholesale-sales-week': () => <WholesaleSalesCard />,
        'quick-actions': () => <QuickActions />,
    };

    return (
        <PullToRefresh onRefresh={handleRefresh}>
            <div className="space-y-8 animate-in fade-in-50">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
                        <p className="text-muted-foreground">Real-time business insights and analytics</p>
                    </div>
                    <Button variant="outline" onClick={() => setCustomizeOpen(true)} aria-label="Customize dashboard" title="Customize dashboard">
                        <Settings2 className="w-4 h-4" />
                    </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {layout.filter((w) => w.visible).map((w) => (
                        <div key={w.id} className={WIDGET_DEFINITIONS_BY_ID[w.id]?.span || 'col-span-1'}>
                            {renderers[w.id]?.()}
                        </div>
                    ))}
                </div>

                <DashboardCustomizeDialog
                    open={customizeOpen}
                    onOpenChange={setCustomizeOpen}
                    layout={layout}
                    onLayoutChange={setLayout}
                />
            </div>
        </PullToRefresh>
    );
}
