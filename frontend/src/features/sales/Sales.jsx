import { useState, useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import DatePicker from '../../components/DatePicker';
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
import { ArrowLeft, Search } from 'lucide-react';
import { toast } from 'sonner';
import SalesList from './components/SalesList';
import NewSale from './components/NewSale';
import SaleViewDialog from './components/SaleViewDialog';
import SaleEditDialog from './components/SaleEditDialog';
import SalesReceipt from './components/SalesReceipt';

const PAGE_SIZE = 50;

export default function Sales() {
    const location = useLocation();
    const navigate = useNavigate();
    const [view, setView] = useState('list'); // 'list' or 'pos'
    const [selectedSale, setSelectedSale] = useState(null);
    const [editSale, setEditSale] = useState(null);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [receiptSaleId, setReceiptSaleId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });
    const queryClient = useQueryClient();

    // Lets the layout's context-aware FAB switch to the POS view without navigating
    useEffect(() => {
        const handler = () => setView('pos');
        window.addEventListener('repairstock:new-sale', handler);
        return () => window.removeEventListener('repairstock:new-sale', handler);
    }, []);

    // Lets Dashboard's Quick Actions jump straight into the POS view
    useEffect(() => {
        if (location.state?.autoOpen) {
            setView('pos');
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const {
        data,
        isLoading: salesLoading,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: ['sales', searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async ({ pageParam = 0 }) => {
            const params = { skip: pageParam, limit: PAGE_SIZE };
            if (searchQuery) params.search = searchQuery;
            if (dateRange.start_date && dateRange.end_date) {
                params.start_date = dateRange.start_date;
                params.end_date = dateRange.end_date;
            }
            const res = await axiosInstance.get('/sales', { params });
            return res.data;
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) =>
            lastPage.length === PAGE_SIZE ? allPages.flat().length : undefined,
    });
    const sales = data?.pages.flat() ?? [];

    const cancelMutation = useMutation({
        mutationFn: async (saleId) => await axiosInstance.delete(`/sales/${saleId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sales'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success('Sale cancelled — stock restored');
            setSelectedSale(null);
            setCancelTarget(null);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to cancel sale')),
    });

    const handleSaleComplete = () => {
        refetch();
        setView('list');
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex flex-row justify-between items-center gap-4 shrink-0">
                <div className="min-w-0">
                    <h1 className="text-3xl font-bold tracking-tight text-foreground truncate">Sales & POS</h1>
                    <p className="text-muted-foreground">Manage transactions and point of sale</p>
                </div>

                {view === 'pos' && (
                    <Button variant="outline" onClick={() => setView('list')} className="gap-2 shrink-0">
                        <ArrowLeft className="w-4 h-4" /> Back to History
                    </Button>
                )}
            </div>

            {view === 'list' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search customer..."
                            className="pl-9 bg-card"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <DatePicker
                        placeholder="From date"
                        value={dateRange.start_date}
                        onChange={(val) => setDateRange((prev) => ({ ...prev, start_date: val }))}
                    />
                    <DatePicker
                        placeholder="To date"
                        value={dateRange.end_date}
                        onChange={(val) => setDateRange((prev) => ({ ...prev, end_date: val }))}
                    />
                </div>
            )}

            <div className="flex-1 min-h-0">
                {view === 'list' ? (
                    <SalesList
                        sales={sales}
                        loading={salesLoading}
                        onViewSale={(sale) => setSelectedSale(sale)}
                        onLoadMore={fetchNextPage}
                        hasMore={hasNextPage}
                        loadingMore={isFetchingNextPage}
                    />
                ) : (
                    <NewSale
                        onComplete={handleSaleComplete}
                        onCancel={() => setView('list')}
                    />
                )}
            </div>

            <SaleViewDialog
                open={!!selectedSale}
                onOpenChange={(open) => { if (!open) setSelectedSale(null); }}
                sale={selectedSale}
                onEdit={() => { setEditSale(selectedSale); setSelectedSale(null); }}
                onCancelSale={() => { setCancelTarget(selectedSale); setSelectedSale(null); }}
                onPrintReceipt={() => setReceiptSaleId(selectedSale.id)}
            />

            <SaleEditDialog
                open={!!editSale}
                onOpenChange={(open) => { if (!open) setEditSale(null); }}
                sale={editSale}
            />

            <SalesReceipt
                open={!!receiptSaleId}
                onOpenChange={(open) => { if (!open) setReceiptSaleId(null); }}
                saleId={receiptSaleId}
            />

            <AlertDialog open={!!cancelTarget} onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Cancel Sale</AlertDialogTitle>
                        <AlertDialogDescription>
                            Cancel sale to <strong>{cancelTarget?.customer_name}</strong> for <strong>₹{cancelTarget?.total}</strong>?
                            This will restore stock and reverse the balance.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep Sale</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={() => cancelMutation.mutate(cancelTarget.id)}
                            disabled={cancelMutation.isPending}
                        >
                            Cancel Sale
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
