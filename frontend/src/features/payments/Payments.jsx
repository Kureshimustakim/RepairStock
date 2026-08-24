import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { TrendingUp, TrendingDown, IndianRupee, Download, Loader2 } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import StatTile from '../../components/StatTile';
import SearchDateFilter from '../../components/SearchDateFilter';
import PaymentList from './components/PaymentList';
import PaymentDialog from './components/PaymentDialog';
import { exportCsv } from '../../utils/csvExport';
import { toast } from 'sonner';

export default function Payments() {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });
    const [dialogOpen, setDialogOpen] = useState(false);
    const [prefill, setPrefill] = useState(null);
    const [exporting, setExporting] = useState(false);

    // Lets the layout's context-aware FAB open the Record Payment dialog without navigating
    useEffect(() => {
        const handler = () => setDialogOpen(true);
        window.addEventListener('repairstock:record-payment', handler);
        return () => window.removeEventListener('repairstock:record-payment', handler);
    }, []);

    // Lets a Purchase's "Pay Now" shortcut jump straight into a pre-filled payment
    useEffect(() => {
        if (location.state?.autoOpen) {
            setPrefill(location.state.prefill || null);
            setDialogOpen(true);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const { data: payments = [], isLoading } = useQuery({
        queryKey: ['payments'],
        queryFn: async () => (await axiosInstance.get('/payments')).data
    });

    const filteredPayments = payments.filter(p => {
        if (searchQuery && !(p.entity_name || '').toLowerCase().includes(searchQuery.toLowerCase())) return false;
        if (dateRange.start_date || dateRange.end_date) {
            const created = new Date(p.created_at);
            if (dateRange.start_date && created < new Date(`${dateRange.start_date}T00:00:00`)) return false;
            if (dateRange.end_date && created > new Date(`${dateRange.end_date}T23:59:59`)) return false;
        }
        return true;
    });

    const stats = {
        received: payments.filter(p => p.entity_type === 'customer').reduce((sum, p) => sum + p.amount, 0),
        paid: payments.filter(p => p.entity_type === 'supplier').reduce((sum, p) => sum + p.amount, 0),
        expenses: payments.filter(p => p.entity_type === 'expense').reduce((sum, p) => sum + p.amount, 0),
    };

    // Group payments by entity for breakdown
    const entityBreakdown = payments.reduce((acc, p) => {
        const key = `${p.entity_type}:${p.entity_id}`;
        if (!acc[key]) {
            acc[key] = { entity_name: p.entity_name, entity_type: p.entity_type, total: 0, count: 0 };
        }
        acc[key].total += p.amount;
        acc[key].count += 1;
        return acc;
    }, {});

    const topCustomerPayments = Object.values(entityBreakdown)
        .filter(e => e.entity_type === 'customer')
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    const topSupplierPayments = Object.values(entityBreakdown)
        .filter(e => e.entity_type === 'supplier')
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    const topExpenses = Object.values(entityBreakdown)
        .filter(e => e.entity_type === 'expense')
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    const handleExport = async () => {
        setExporting(true);
        try {
            const rows = filteredPayments.map((p) => [
                p.entity_type, p.entity_name, p.amount, p.payment_method,
                p.notes, new Date(p.created_at).toLocaleString('en-IN'), p.created_by,
            ]);
            await exportCsv(
                ['Type', 'Party', 'Amount', 'Method', 'Notes', 'Date', 'Created By'],
                rows,
                'payments_export'
            );
        } catch (err) {
            toast.error('Failed to export payments');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex justify-between items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Payments</h1>
                    <p className="text-muted-foreground">Track financial transactions</p>
                </div>
                <Button variant="outline" onClick={handleExport} disabled={exporting} className="gap-2 shrink-0" aria-label="Export CSV">
                    {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span className="hidden sm:inline">Export</span>
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-2">
                <StatTile compact label="Total Received" value={`₹${stats.received.toLocaleString('en-IN')}`} icon={TrendingUp} color="green" />
                <StatTile compact label="Total Paid" value={`₹${stats.paid.toLocaleString('en-IN')}`} icon={TrendingDown} color="red" />
                <StatTile compact label="Total Expenses" value={`₹${stats.expenses.toLocaleString('en-IN')}`} icon={IndianRupee} color="amber" />
            </div>

            {/* Per-entity breakdown */}
            {payments.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {topCustomerPayments.length > 0 && (
                        <Card>
                            <CardContent className="p-4">
                                <h4 className="text-sm font-semibold text-muted-foreground mb-3">Top Customer Payments</h4>
                                <div className="space-y-2">
                                    {topCustomerPayments.map((e, i) => (
                                        <div key={i} className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate mr-2">{e.entity_name}</span>
                                            <span className="text-green-600 font-semibold whitespace-nowrap">
                                                ₹{e.total.toLocaleString('en-IN')} ({e.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                    {topSupplierPayments.length > 0 && (
                        <Card>
                            <CardContent className="p-4">
                                <h4 className="text-sm font-semibold text-muted-foreground mb-3">Top Supplier Payments</h4>
                                <div className="space-y-2">
                                    {topSupplierPayments.map((e, i) => (
                                        <div key={i} className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate mr-2">{e.entity_name}</span>
                                            <span className="text-red-500 font-semibold whitespace-nowrap">
                                                ₹{e.total.toLocaleString('en-IN')} ({e.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                    {topExpenses.length > 0 && (
                        <Card>
                            <CardContent className="p-4">
                                <h4 className="text-sm font-semibold text-muted-foreground mb-3">Top Expenses</h4>
                                <div className="space-y-2">
                                    {topExpenses.map((e, i) => (
                                        <div key={i} className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate mr-2">{e.entity_name}</span>
                                            <span className="text-amber-600 font-semibold whitespace-nowrap">
                                                ₹{e.total.toLocaleString('en-IN')} ({e.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            <SearchDateFilter
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search transactions..."
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
            />

            <PaymentList payments={filteredPayments} loading={isLoading} />

            <PaymentDialog
                open={dialogOpen}
                onOpenChange={(open) => { setDialogOpen(open); if (!open) setPrefill(null); }}
                prefill={prefill}
            />
        </div>
    );
}
