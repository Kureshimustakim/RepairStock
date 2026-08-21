import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Wrench } from 'lucide-react';
import { axiosInstance } from '../../../App';
import { ACTIVE_STATUSES, isInProgress, isOverdue } from '../../repairs/utils/repairStatus';

export default function RepairStatusCard({ className }) {
    const navigate = useNavigate();

    const { data: jobs = [], isLoading } = useQuery({
        queryKey: ['repair-jobs'],
        // This card needs the raw job list (to evaluate isOverdue per job,
        // which a status-only count can't express) -- explicit high limit
        // preserves the pre-pagination "fetch everything" behavior just for
        // this widget, distinct from the Repairs page's own paginated list.
        queryFn: async () => (await axiosInstance.get('/repair-jobs', { params: { limit: 1000 } })).data
    });

    const inShopCount = jobs.filter((j) => isInProgress(j.status)).length;
    const overdueCount = jobs.filter((j) => isOverdue(j)).length;

    const counts = ACTIVE_STATUSES.reduce((acc, col) => {
        acc[col.id] = jobs.filter((job) => job.status === col.id).length;
        return acc;
    }, {});

    const goToStatus = (status) => {
        navigate('/staff/repairs', { state: { autoOpen: true, status } });
    };

    return (
        <Card className={className}>
            <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between gap-3">
                    <CardTitle
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => navigate('/staff/repairs')}
                    >
                        <div className="p-2 rounded-lg bg-emerald-100">
                            <Wrench className="h-5 w-5 text-emerald-600" />
                        </div>
                        Repairs in Shop
                    </CardTitle>
                    {!isLoading && (
                        <p className="text-5xl font-bold cursor-pointer shrink-0" onClick={() => navigate('/staff/repairs')}>
                            {inShopCount}
                        </p>
                    )}
                </div>
                <CardDescription>Tap a status to jump straight to it.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-3">
                {isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading repair jobs...</p>
                ) : (
                    <>
                        <div className="flex flex-wrap gap-1.5">
                            {ACTIVE_STATUSES.filter((col) => counts[col.id] > 0).map((col) => (
                                <button
                                    key={col.id}
                                    onClick={() => goToStatus(col.id)}
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${col.border} ${col.bg} ${col.color} hover:opacity-80 transition-opacity`}
                                >
                                    {counts[col.id]} {col.label.toLowerCase()}
                                </button>
                            ))}
                            {overdueCount > 0 && (
                                <span className="px-2.5 py-1 rounded-full text-xs font-semibold border border-red-200 bg-red-100 text-red-700">
                                    {overdueCount} overdue
                                </span>
                            )}
                            {inShopCount === 0 && (
                                <p className="text-sm text-muted-foreground">No active repairs right now.</p>
                            )}
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}
