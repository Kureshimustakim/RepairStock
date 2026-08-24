import { useState, useEffect } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { ShoppingBag, Truck, Download, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import SearchDateFilter from '../../components/SearchDateFilter';
import { exportCsv } from '../../utils/csvExport';

const PAGE_SIZE = 50;
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { toast } from 'sonner';
import StatTile from '../../components/StatTile';
import PurchaseList from './components/PurchaseList';
import PurchaseDialog from './components/PurchaseDialog';
import PurchaseViewDialog from './components/PurchaseViewDialog';

export default function Purchases() {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPurchase, setEditingPurchase] = useState(null);
    const [selectedPurchase, setSelectedPurchase] = useState(null);
    const [prefillProductId, setPrefillProductId] = useState(null);
    const [prefillSupplierId, setPrefillSupplierId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });
    const [exporting, setExporting] = useState(false);
    const queryClient = useQueryClient();

    // Lets the layout's context-aware FAB open the Add dialog without navigating
    useEffect(() => {
        const handler = () => setDialogOpen(true);
        window.addEventListener('repairstock:new-purchase', handler);
        return () => window.removeEventListener('repairstock:new-purchase', handler);
    }, []);

    // Lets Dashboard's Quick Actions jump straight into the Add dialog, and
    // Low Stock Alerts' "Reorder" shortcut pre-fill a starting line item
    useEffect(() => {
        if (location.state?.autoOpen) {
            setPrefillProductId(location.state.prefillProductId || null);
            setPrefillSupplierId(location.state.prefillSupplierId || null);
            setDialogOpen(true);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const filterParams = {};
    if (searchQuery) filterParams.search = searchQuery;
    if (dateRange.start_date && dateRange.end_date) {
        filterParams.start_date = dateRange.start_date;
        filterParams.end_date = dateRange.end_date;
    }

    const {
        data,
        isLoading,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: ['purchases', searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async ({ pageParam = 0 }) => {
            const res = await axiosInstance.get('/purchases', { params: { ...filterParams, skip: pageParam, limit: PAGE_SIZE } });
            return res.data;
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) =>
            lastPage.length === PAGE_SIZE ? allPages.flat().length : undefined,
    });
    const purchases = data?.pages.flat() ?? [];

    const { data: summary } = useQuery({
        queryKey: ['purchases-summary', searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async () => (await axiosInstance.get('/purchases/summary', { params: filterParams })).data,
    });

    const deleteMutation = useMutation({
        mutationFn: async (purchaseId) => await axiosInstance.delete(`/purchases/${purchaseId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            queryClient.invalidateQueries({ queryKey: ['purchases-summary'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success('Purchase deleted — stock and balance reversed');
            setSelectedPurchase(null);
            setDeleteTarget(null);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete purchase')),
    });

    const stats = {
        total: summary?.count ?? 0,
        amount: summary?.total_value ?? 0,
        due: summary?.total_due ?? 0,
    };

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await axiosInstance.get('/purchases', { params: { ...filterParams, skip: 0, limit: 5000 } });
            const rows = res.data.map((p) => [
                p.supplier_name, new Date(p.created_at).toLocaleString('en-IN'),
                p.items?.length || 0, p.subtotal, p.total, p.paid_amount, p.due_amount,
                p.payment_method, p.created_by,
            ]);
            await exportCsv(
                ['Supplier', 'Date', 'Items', 'Subtotal', 'Total', 'Paid', 'Due', 'Payment Method', 'Created By'],
                rows,
                'purchases_export'
            );
        } catch (err) {
            toast.error('Failed to export purchases');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex justify-between items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Purchases</h1>
                    <p className="text-muted-foreground">Manage inventory procurement</p>
                </div>
                <Button variant="outline" onClick={handleExport} disabled={exporting} className="gap-2 shrink-0" aria-label="Export CSV">
                    {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span className="hidden sm:inline">Export</span>
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-2">
                <StatTile compact label="Total Orders" value={stats.total} icon={ShoppingBag} color="primary" />
                <StatTile compact label="Total Value" value={`₹${stats.amount.toLocaleString('en-IN')}`} icon={Truck} color="indigo" />
                <StatTile compact label="Outstanding Dues" value={`₹${stats.due.toLocaleString('en-IN')}`} icon={ShoppingBag} color="red" />
            </div>

            <SearchDateFilter
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search by supplier..."
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
            />

            <PurchaseList
                purchases={purchases}
                loading={isLoading}
                onViewPurchase={(p) => setSelectedPurchase(p)}
                onLoadMore={fetchNextPage}
                hasMore={hasNextPage}
                loadingMore={isFetchingNextPage}
            />

            <PurchaseDialog
                open={dialogOpen}
                onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingPurchase(null); setPrefillProductId(null); setPrefillSupplierId(null); } }}
                purchase={editingPurchase}
                prefillProductId={prefillProductId}
                prefillSupplierId={prefillSupplierId}
            />

            <PurchaseViewDialog
                open={!!selectedPurchase}
                onOpenChange={(open) => { if (!open) setSelectedPurchase(null); }}
                purchase={selectedPurchase}
                onEdit={() => { setEditingPurchase(selectedPurchase); setDialogOpen(true); setSelectedPurchase(null); }}
                onDeletePurchase={() => { setDeleteTarget(selectedPurchase); setSelectedPurchase(null); }}
            />

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Purchase</AlertDialogTitle>
                        <AlertDialogDescription>
                            Delete purchase from <strong>{deleteTarget?.supplier_name}</strong> for <strong>₹{deleteTarget?.total}</strong>?
                            This will reverse stock and supplier balance.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={() => deleteMutation.mutate(deleteTarget.id)}
                            disabled={deleteMutation.isPending}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
