import { useState, useEffect } from 'react';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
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

    const PAGE_SIZE = 50;
    const {
        data,
        isLoading,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: ['payments', 'list', searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async ({ pageParam = 0 }) => {
            const params = { skip: pageParam, limit: PAGE_SIZE };
            if (searchQuery) params.search = searchQuery;
            if (dateRange.start_date) params.start_date = dateRange.start_date;
            if (dateRange.end_date) params.end_date = dateRange.end_date;
            const res = await axiosInstance.get('/payments', { params });
            return res.data;
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) =>
            lastPage.length === PAGE_SIZE ? allPages.flat().length : undefined,
    });
    const filteredPayments = data?.pages.flat() ?? [];

    // Totals + top-5-per-type breakdown, computed server-side over the whole
    // collection (not the search/date filter above) -- these stay constant
    // while only the visible list is filtered, same as before pagination.
    const { data: summary } = useQuery({
        queryKey: ['payments', 'summary'],
        queryFn: async () => (await axiosInstance.get('/payments/summary')).data
    });

    const stats = {
        received: summary?.received ?? 0,
        paid: summary?.paid ?? 0,
        expenses: summary?.expenses ?? 0,
    };
    const topCustomerPayments = summary?.top_customer ?? [];
    const topSupplierPayments = summary?.top_supplier ?? [];
    const topExpenses = summary?.top_expenses ?? [];
    const hasAnyPayments = topCustomerPayments.length > 0 || topSupplierPayments.length > 0 || topExpenses.length > 0;

    const handleExport = async () => {
        setExporting(true);
        try {
            // Exports everything matching the current filter, not just the
            // page(s) loaded so far in the infinite-scroll list.
            const params = { skip: 0, limit: 5000 };
            if (searchQuery) params.search = searchQuery;
            if (dateRange.start_date) params.start_date = dateRange.start_date;
            if (dateRange.end_date) params.end_date = dateRange.end_date;
            const res = await axiosInstance.get('/payments', { params });
            const rows = res.data.map((p) => [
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
            {hasAnyPayments && (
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

            <PaymentList
                payments={filteredPayments}
                loading={isLoading}
                onLoadMore={fetchNextPage}
                hasMore={hasNextPage}
                loadingMore={isFetchingNextPage}
            />

            <PaymentDialog
                open={dialogOpen}
                onOpenChange={(open) => { setDialogOpen(open); if (!open) setPrefill(null); }}
                prefill={prefill}
            />
        </div>
    );
}
