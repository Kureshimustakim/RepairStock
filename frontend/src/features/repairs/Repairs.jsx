import { useState, useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import RepairDialog from './components/RepairDialog';
import RepairsList from './components/RepairsList';
import { exportCsv } from '../../utils/csvExport';
import { toast } from 'sonner';

const PAGE_SIZE = 50;

export default function Repairs() {
    const location = useLocation();
    const navigate = useNavigate();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });
    // Read synchronously (not in an effect) so it's already correct on first
    // fetch -- setting it a tick later via an effect would arrive too late
    // for the very first query to pick up.
    const [activeFilter, setActiveFilter] = useState(() => (location.state?.autoOpen ? location.state.status || 'All' : 'All'));

    // Lets Dashboard's Repair Status card jump straight to a status filter
    useEffect(() => {
        if (location.state?.autoOpen) {
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    // Lets the layout's context-aware FAB open the New Ticket dialog without navigating
    useEffect(() => {
        const handler = () => setDialogOpen(true);
        window.addEventListener('repairstock:new-ticket', handler);
        return () => window.removeEventListener('repairstock:new-ticket', handler);
    }, []);

    const filterParams = { status_filter: activeFilter !== 'All' ? activeFilter : undefined };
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
        queryKey: ['repair-jobs', activeFilter, searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async ({ pageParam = 0 }) => {
            const res = await axiosInstance.get('/repair-jobs', { params: { ...filterParams, skip: pageParam, limit: PAGE_SIZE } });
            return res.data;
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) =>
            lastPage.length === PAGE_SIZE ? allPages.flat().length : undefined,
    });
    const jobs = data?.pages.flat() ?? [];

    const { data: counts = {} } = useQuery({
        queryKey: ['repair-jobs-counts', searchQuery, dateRange.start_date, dateRange.end_date],
        queryFn: async () => (await axiosInstance.get('/repair-jobs/status-counts', {
            params: searchQuery || (dateRange.start_date && dateRange.end_date) ? filterParams : {},
        })).data,
    });

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await axiosInstance.get('/repair-jobs', { params: { ...filterParams, skip: 0, limit: 5000 } });
            const rows = res.data.map((j) => [
                j.job_id, j.customer_name, j.customer_phone, j.device_brand, j.device_model,
                j.problem, j.status, j.cost_estimate, j.actual_cost, j.advance, j.payment_status,
                new Date(j.created_at).toLocaleString('en-IN'), j.created_by,
            ]);
            await exportCsv(
                ['Job ID', 'Customer', 'Phone', 'Brand', 'Model', 'Problem', 'Status', 'Estimate', 'Actual Cost', 'Advance', 'Payment Status', 'Date', 'Created By'],
                rows,
                'repairs_export'
            );
        } catch (err) {
            toast.error('Failed to export repairs');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex justify-between items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Repair Jobs</h1>
                    <p className="text-muted-foreground">Track repair status and tickets</p>
                </div>
                <Button variant="outline" onClick={handleExport} disabled={exporting} className="gap-2 shrink-0" aria-label="Export CSV">
                    {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span className="hidden sm:inline">Export</span>
                </Button>
            </div>

            <RepairsList
                jobs={jobs}
                loading={isLoading}
                counts={counts}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                activeFilter={activeFilter}
                onFilterChange={setActiveFilter}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                onLoadMore={fetchNextPage}
                hasMore={hasNextPage}
                loadingMore={isFetchingNextPage}
            />

            <RepairDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                jobToEdit={null}
            />
        </div>
    );
}
