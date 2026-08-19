import { useMemo, useState } from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { ScrollArea } from '../../../components/ui/scroll-area';
import { Clock, Wrench, CheckCircle2, User, Edit, AlertCircle, XCircle, Phone, Smartphone } from 'lucide-react';
import { buildBackendAssetUrl } from '../../../App';
import { getDeviceBrandStyle } from '../utils/deviceBrand';

export const STATUS_COLUMNS = [
    { id: 'Pending', label: 'Pending', icon: Clock, color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-200' },
    { id: 'In Progress', label: 'In Progress', icon: Wrench, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-200' },
    { id: 'Ready for Pickup', label: 'Ready', icon: CheckCircle2, color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-200' },
    { id: 'Completed', label: 'Completed', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-200' },
    { id: 'Cancelled', label: 'Cancelled', icon: XCircle, color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-200' },
];

// Only meaningful for jobs still in an active (non-terminal) status -- a
// completed/cancelled job isn't "stuck" waiting on anything anymore.
const ACTIVE_STATUSES = ['Pending', 'In Progress', 'Ready for Pickup'];

function daysSince(dateStr) {
    if (!dateStr) return null;
    const created = new Date(dateStr);
    if (Number.isNaN(created.getTime())) return null;
    return Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24));
}

export function AgeBadge({ job }) {
    if (!ACTIVE_STATUSES.includes(job.status)) return null;
    const days = daysSince(job.created_at);
    if (days === null) return null;
    const label = days === 0 ? 'Today' : days === 1 ? '1 day ago' : `${days} days ago`;
    const colorClass = days >= 5
        ? 'bg-red-100 text-red-600'
        : days >= 2
            ? 'bg-amber-100 text-amber-700'
            : 'bg-muted text-muted-foreground';
    return (
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${colorClass}`}>
            {label}
        </span>
    );
}

function DeviceThumb({ job }) {
    if (job.image_url) {
        return (
            <img
                src={buildBackendAssetUrl(job.image_url)}
                alt={job.device_model}
                className="w-10 h-10 rounded-lg object-cover shrink-0"
            />
        );
    }
    return (
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${getDeviceBrandStyle(job.device_model).className}`}>
            <Smartphone className="w-5 h-5" />
        </div>
    );
}

function ColumnJobs({ jobs, onViewDetail, onEdit }) {
    return (
        <div className="flex flex-col gap-3 pr-2 pb-2">
            {jobs?.map((job) => (
                <Card
                    key={job.job_id}
                    className={`cursor-pointer hover:shadow-lg transition-all border-l-4 group ${job.is_urgent ? 'border-l-red-500' : 'border-l-transparent hover:border-l-primary'}`}
                    onClick={() => onViewDetail(job)}
                >
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-start gap-3">
                            <DeviceThumb job={job} />
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start gap-2">
                                    <h4 className="font-bold text-sm line-clamp-1 min-w-0">{job.device_model}</h4>
                                    <span className="text-xs font-mono text-muted-foreground bg-secondary px-1 rounded shrink-0">
                                        #{job.job_id}
                                    </span>
                                </div>
                                {job.is_urgent && (
                                    <Badge variant="destructive" className="mt-1 text-[10px] px-1.5 py-0">Urgent</Badge>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate min-w-0">{job.customer_name}</span>
                                {job.customer_phone && (
                                    <a
                                        href={`tel:${job.customer_phone}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="shrink-0 text-primary hover:text-primary/80"
                                        title="Call customer"
                                    >
                                        <Phone className="w-3 h-3" />
                                    </a>
                                )}
                            </div>
                            <AgeBadge job={job} />
                        </div>

                        <div className="text-xs bg-muted/50 p-2 rounded text-muted-foreground line-clamp-2">
                            <AlertCircle className="w-3 h-3 inline mr-1" />
                            {job.problem}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t mt-2">
                            <span className="font-bold text-primary">₹{job.actual_cost || job.cost_estimate}</span>
                            <div className="flex items-center gap-1">
                                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${job.payment_status === 'Paid'
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-red-100 text-red-600'
                                    }`}>
                                    {job.payment_status || 'Unpaid'}
                                </span>
                                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onEdit(job); }}>
                                    <Edit className="w-3 h-3" />
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
            {(!jobs || jobs.length === 0) && (
                <div className="h-32 flex items-center justify-center border-2 border-dashed rounded-xl text-muted-foreground text-xs">
                    No jobs
                </div>
            )}
        </div>
    );
}

export default function RepairKanban({ jobs, onViewDetail, onEdit, initialStatus }) {
    const [activeStatus, setActiveStatus] = useState(initialStatus || STATUS_COLUMNS[0].id);

    const columns = useMemo(() => {
        const cols = STATUS_COLUMNS.reduce((acc, col) => {
            acc[col.id] = [];
            return acc;
        }, {});

        jobs.forEach(job => {
            if (cols[job.status]) {
                cols[job.status].push(job);
            }
        });
        // Urgent jobs float to the top of their column; stable otherwise.
        Object.keys(cols).forEach((id) => {
            cols[id].sort((a, b) => (b.is_urgent ? 1 : 0) - (a.is_urgent ? 1 : 0));
        });
        return cols;
    }, [jobs]);

    return (
        <div>
            {/* Mobile: status tabs + single column */}
            <div className="md:hidden">
                <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1">
                    {STATUS_COLUMNS.map((col) => (
                        <button
                            key={col.id}
                            onClick={() => setActiveStatus(col.id)}
                            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${activeStatus === col.id
                                ? `${col.bg} ${col.color} ${col.border}`
                                : 'text-muted-foreground bg-muted border-transparent'
                                }`}
                        >
                            <col.icon className="w-3.5 h-3.5" />
                            {col.label}
                            <span className="opacity-70">{columns[col.id]?.length || 0}</span>
                        </button>
                    ))}
                </div>
                <ColumnJobs jobs={columns[activeStatus]} onViewDetail={onViewDetail} onEdit={onEdit} />
            </div>

            {/* Desktop: side-by-side columns */}
            <div className="hidden md:flex h-[calc(100vh-220px)] overflow-x-auto gap-4 pb-4">
                {STATUS_COLUMNS.map((col) => (
                    <div key={col.id} className="flex-shrink-0 w-80 flex flex-col gap-3">
                        <div className={`flex items-center gap-2 p-3 rounded-xl border ${col.border} ${col.bg} backdrop-blur-sm`}>
                            <col.icon className={`w-5 h-5 ${col.color}`} />
                            <h3 className={`font-bold ${col.color}`}>{col.label}</h3>
                            <span className="ml-auto bg-white/50 px-2 py-0.5 rounded-md text-xs font-bold">
                                {columns[col.id]?.length || 0}
                            </span>
                        </div>

                        <ScrollArea className="flex-1">
                            <ColumnJobs jobs={columns[col.id]} onViewDetail={onViewDetail} onEdit={onEdit} />
                        </ScrollArea>
                    </div>
                ))}
            </div>
        </div>
    );
}
