import { useMemo, useState } from 'react';
import { Card, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { ScrollArea } from '../../../components/ui/scroll-area';
import { Clock, Wrench, CheckCircle2, User, Edit, AlertCircle } from 'lucide-react';

const STATUS_COLUMNS = [
    { id: 'Pending', label: 'Pending', icon: Clock, color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-200' },
    { id: 'In Progress', label: 'In Progress', icon: Wrench, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-200' },
    { id: 'Ready for Pickup', label: 'Ready', icon: CheckCircle2, color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-200' },
    { id: 'Completed', label: 'Completed', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10', border: 'border-green-200' },
];

function ColumnJobs({ jobs, onEdit, onPrintReceipt }) {
    return (
        <div className="flex flex-col gap-3 pr-2 pb-2">
            {jobs?.map((job) => (
                <Card
                    key={job.job_id}
                    className="cursor-pointer hover:shadow-lg transition-all border-l-4 border-l-transparent hover:border-l-primary group"
                    onClick={() => onEdit(job)}
                >
                    <CardContent className="p-4 space-y-3">
                        <div className="flex justify-between items-start">
                            <h4 className="font-bold text-sm line-clamp-1">{job.device_model}</h4>
                            <span className="text-xs font-mono text-muted-foreground bg-secondary px-1 rounded">
                                #{job.job_id}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <User className="w-3 h-3" />
                            <span className="truncate">{job.customer_name}</span>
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
                                <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.stopPropagation(); onEdit(job); }}>
                                    <Edit className="w-3 h-3" />
                                </Button>
                                {(job.status === 'Completed' || job.status === 'Ready for Pickup') && onPrintReceipt && (
                                    <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" title="Print Receipt" onClick={(e) => { e.stopPropagation(); onPrintReceipt(job); }}>
                                        <span className="text-[10px]">🖨</span>
                                    </Button>
                                )}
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

export default function RepairKanban({ jobs, onEdit, onPrintReceipt }) {
    const [activeStatus, setActiveStatus] = useState(STATUS_COLUMNS[0].id);

    const columns = useMemo(() => {
        const cols = STATUS_COLUMNS.reduce((acc, col) => {
            acc[col.id] = [];
            return acc;
        }, {});

        // Also handle Cancelled or other statuses by grouping them into a "Cancelled" or similar if needed.
        // For now we just filter primarily by the columns we defined.
        jobs.forEach(job => {
            if (cols[job.status]) {
                cols[job.status].push(job);
            }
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
                <ColumnJobs jobs={columns[activeStatus]} onEdit={onEdit} onPrintReceipt={onPrintReceipt} />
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
                            <ColumnJobs jobs={columns[col.id]} onEdit={onEdit} onPrintReceipt={onPrintReceipt} />
                        </ScrollArea>
                    </div>
                ))}
            </div>
        </div>
    );
}
