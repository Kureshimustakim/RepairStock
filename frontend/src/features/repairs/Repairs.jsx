import { useState, useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus } from 'lucide-react';
import RepairDialog from './components/RepairDialog';
import RepairsList from './components/RepairsList';

const PAGE_SIZE = 50;

export default function Repairs() {
    const location = useLocation();
    const navigate = useNavigate();
    const [dialogOpen, setDialogOpen] = useState(false);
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

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex justify-between items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Repair Jobs</h1>
                    <p className="text-muted-foreground">Track repair status and tickets</p>
                </div>
                <Button onClick={() => setDialogOpen(true)} className="gap-2 shadow-lg btn-premium">
                    <Plus className="w-4 h-4" /> New Ticket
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
