import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import StatusPill from './StatusPill';
import { Smartphone, Phone, Loader2 } from 'lucide-react';
import { buildBackendAssetUrl } from '../../../App';
import SearchDateFilter from '../../../components/SearchDateFilter';
import ListSkeleton from '../../../components/ListSkeleton';
import { ACTIVE_STATUSES } from '../utils/repairStatus';
import { getDeviceBrandStyle } from '../utils/deviceBrand';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

function RepairRow({ job }) {
    const navigate = useNavigate();
    const brandStyle = getDeviceBrandStyle(job.device_brand);

    return (
        <Card
            className={`cursor-pointer hover:shadow-md transition-all border-l-4 ${job.is_urgent ? 'border-l-red-500' : 'border-l-transparent'}`}
            onClick={() => navigate(`/staff/repairs/${job.job_id}`)}
        >
            <CardContent className="p-3 flex items-center gap-3">
                {job.image_url ? (
                    <img
                        src={buildBackendAssetUrl(job.image_url)}
                        alt={job.device_model}
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                    />
                ) : (
                    <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${brandStyle.className}`}>
                        <Smartphone className="w-5 h-5" />
                    </div>
                )}
                <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                            {job.customer_name}
                            {job.is_urgent && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Urgent</Badge>}
                        </span>
                        <span className="font-bold text-sm shrink-0">{fmt(job.actual_cost || job.cost_estimate)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                        {[job.device_brand, job.device_model].filter(Boolean).join(' ')} · {job.problem}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-muted-foreground truncate">
                            {job.job_id}{job.created_by && ` · by ${job.created_by}`}
                        </span>
                        <StatusPill job={job} />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export default function RepairsList({
    jobs, loading, counts,
    searchQuery, onSearchChange,
    activeFilter, onFilterChange,
    dateRange, onDateRangeChange,
    onLoadMore, hasMore, loadingMore,
}) {
    // Backend already applies search/status/date filtering and sorts by
    // date -- only the urgent-first ordering is still done client-side,
    // scoped to whatever page is currently loaded.
    const sortedJobs = [...jobs].sort((a, b) => (b.is_urgent ? 1 : 0) - (a.is_urgent ? 1 : 0));

    return (
        <div className="space-y-4">
            <SearchDateFilter
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                searchPlaceholder="Search customer, phone or job ID..."
                dateRange={dateRange}
                onDateRangeChange={onDateRangeChange}
            />

            <Tabs value={activeFilter} onValueChange={onFilterChange}>
                <TabsList className="w-full bg-card border border-border shadow-premium p-1 rounded-xl">
                    <TabsTrigger value="All" className="rounded-lg font-semibold">All ({counts.All || 0})</TabsTrigger>
                    {ACTIVE_STATUSES.map((s) => {
                        const count = counts[s.id] || 0;
                        if (count === 0 && activeFilter !== s.id) return null;
                        return (
                            <TabsTrigger key={s.id} value={s.id} className="rounded-lg font-semibold whitespace-nowrap">
                                {s.label} ({count})
                            </TabsTrigger>
                        );
                    })}
                </TabsList>
            </Tabs>

            <div className="space-y-2">
                {loading ? (
                    <ListSkeleton />
                ) : sortedJobs.length === 0 ? (
                    <div className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl text-muted-foreground text-sm">
                        <Phone className="w-6 h-6 opacity-40" />
                        No repair jobs found
                    </div>
                ) : (
                    <>
                        {sortedJobs.map((job) => (
                            <RepairRow key={job.job_id} job={job} />
                        ))}
                        {hasMore && (
                            <Button variant="outline" className="w-full gap-2" onClick={onLoadMore} disabled={loadingMore}>
                                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />} Load More
                            </Button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
