import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance, buildBackendAssetUrl } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Separator } from '../../components/ui/separator';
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
import { ArrowLeft, Phone, Smartphone, Package, Pencil, Printer, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import StatusPill from './components/StatusPill';
import CompletePaymentSheet from './components/CompletePaymentSheet';
import RepairDialog from './components/RepairDialog';
import PartsEditorDialog from './components/PartsEditorDialog';
import RepairReceipt from './components/RepairReceipt';
import { ACTIVE_STATUSES, TERMINAL_STATUSES, getActiveStatusIndex, isTerminalStatus, isDelivered } from './utils/repairStatus';
import { getDeviceBrandStyle } from './utils/deviceBrand';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

export default function RepairDetail() {
    const { jobId } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [receiptOpen, setReceiptOpen] = useState(false);
    const [partsDialogOpen, setPartsDialogOpen] = useState(false);
    const [partsAdvanceStatus, setPartsAdvanceStatus] = useState(null);
    const [partsPromptOpen, setPartsPromptOpen] = useState(false);

    const { data: job, isLoading } = useQuery({
        queryKey: ['repair-job', jobId],
        queryFn: async () => (await axiosInstance.get(`/repair-jobs/${jobId}`)).data,
    });

    const updateMutation = useMutation({
        mutationFn: async (payload) => (await axiosInstance.put(`/repair-jobs/${jobId}`, payload)).data,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['repair-job', jobId] });
            queryClient.invalidateQueries({ queryKey: ['repair-jobs'] });
            queryClient.invalidateQueries({ queryKey: ['repair-jobs-counts'] });
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to update repair job')),
    });

    if (isLoading) {
        return <div className="text-center py-20 text-muted-foreground">Loading...</div>;
    }
    if (!job) {
        return <div className="text-center py-20 text-muted-foreground">Repair job not found.</div>;
    }

    const activeIndex = getActiveStatusIndex(job.status);
    const showProgression = !isTerminalStatus(job.status) && !isDelivered(job.status);
    const brandStyle = getDeviceBrandStyle(job.device_brand);
    const due = Math.max(0, (job.actual_cost || job.cost_estimate || 0) - (job.advance || 0));
    const canPrint = job.status === 'Ready for Delivery' || job.status === 'Delivered';

    const handleStatusTap = (statusId) => {
        if (updateMutation.isPending) return;
        if (statusId === 'Delivered') {
            setPaymentSheetOpen(true);
            return;
        }
        if (statusId === 'Ready for Delivery' && !job.parts_used?.length) {
            setPartsPromptOpen(true);
            return;
        }
        updateMutation.mutate({ status: statusId });
    };

    const handleSkipParts = () => {
        setPartsPromptOpen(false);
        updateMutation.mutate({ status: 'Ready for Delivery' });
    };

    const handleAddParts = () => {
        setPartsPromptOpen(false);
        setPartsAdvanceStatus('Ready for Delivery');
        setPartsDialogOpen(true);
    };

    const handleTerminalTap = (statusId, label) => {
        if (updateMutation.isPending) return;
        if (window.confirm(`Mark this repair as "${label}"? This will restore any parts used to inventory and cannot be undone from here.`)) {
            updateMutation.mutate({ status: statusId });
        }
    };

    const handleDeliveryConfirm = (payload) => {
        updateMutation.mutate(payload, {
            onSuccess: () => {
                setPaymentSheetOpen(false);
                toast.success('Repair delivered');
            },
        });
    };

    const handleMarkPaid = () => {
        if (window.confirm('Mark the remaining balance for this repair as paid?')) {
            updateMutation.mutate({ payment_status: 'Paid' });
        }
    };

    return (
        <div className="space-y-4 animate-in fade-in-50 max-w-2xl mx-auto">
            <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" onClick={() => navigate('/staff/repairs')}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-lg font-mono font-bold">{job.job_id}</h1>
            </div>

            {/* Header card */}
            <div className="rounded-xl border bg-card p-4 space-y-4">
                <div className="flex items-start gap-3">
                    {job.image_url ? (
                        <img
                            src={buildBackendAssetUrl(job.image_url)}
                            alt={job.device_model}
                            className="w-16 h-16 rounded-xl object-cover shrink-0"
                        />
                    ) : (
                        <div className={`w-16 h-16 rounded-xl flex items-center justify-center shrink-0 ${brandStyle.className}`}>
                            <Smartphone className="w-8 h-8" />
                        </div>
                    )}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <h2 className="text-xl font-bold leading-tight">
                                {[job.device_brand, job.device_model].filter(Boolean).join(' ')}
                            </h2>
                            <StatusPill job={job} />
                        </div>
                        {job.is_urgent && <Badge variant="destructive" className="mt-1">Urgent</Badge>}
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
                            {job.customer_name} · {job.customer_phone}
                            {job.customer_phone && (
                                <a href={`tel:${job.customer_phone}`} className="text-primary" title="Call customer">
                                    <Phone className="w-3.5 h-3.5" />
                                </a>
                            )}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            {job.expected_delivery
                                ? `Expect by ${new Date(job.expected_delivery).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
                                : 'No delivery date'}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border p-2.5 text-center">
                        <p className="text-[10px] uppercase text-muted-foreground font-semibold">Estimate</p>
                        <p className="font-bold text-green-600">{fmt(job.cost_estimate)}</p>
                    </div>
                    <div className="rounded-lg border p-2.5 text-center">
                        <p className="text-[10px] uppercase text-muted-foreground font-semibold">Advance</p>
                        <p className="font-bold text-red-500">{fmt(job.advance)}</p>
                    </div>
                    <div className="rounded-lg border p-2.5 text-center">
                        <p className="text-[10px] uppercase text-muted-foreground font-semibold">Due</p>
                        <p className="font-bold">{fmt(due)}</p>
                    </div>
                </div>

                {showProgression && (
                    <>
                        <div className="flex flex-wrap gap-1.5">
                            {ACTIVE_STATUSES.map((s, i) => {
                                const done = activeIndex >= 0 && i <= activeIndex;
                                return (
                                    <button
                                        key={s.id}
                                        type="button"
                                        disabled={updateMutation.isPending}
                                        onClick={() => handleStatusTap(s.id)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors disabled:opacity-50 ${done
                                            ? 'bg-green-100 text-green-700 border-green-200'
                                            : 'bg-muted text-muted-foreground border-transparent hover:border-border'
                                            }`}
                                    >
                                        {s.label}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {TERMINAL_STATUSES.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    disabled={updateMutation.isPending}
                                    onClick={() => handleTerminalTap(s.id, s.label)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors disabled:opacity-50"
                                >
                                    <s.icon className="w-3.5 h-3.5" />
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                {updateMutation.isPending && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Updating...</p>
                )}
            </div>

            {/* Reported Issue */}
            <div className="rounded-xl border bg-card p-4 space-y-1">
                <h3 className="font-semibold text-sm">Reported Issue</h3>
                <p className="text-sm text-muted-foreground">{job.problem}</p>
                {job.notes && (
                    <>
                        <h3 className="font-semibold text-sm pt-2">Internal Notes</h3>
                        <p className="text-sm text-muted-foreground">{job.notes}</p>
                    </>
                )}
            </div>

            {/* Costing */}
            <div className="rounded-xl border bg-card p-4 space-y-2">
                <h3 className="font-semibold text-sm">Costing</h3>
                <div className="text-sm space-y-1.5">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Estimate</span>
                        <span className="font-medium">{fmt(job.cost_estimate)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Advance received</span>
                        <span className="font-medium">{fmt(job.advance)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center font-bold">
                        <span>Balance due</span>
                        <div className="flex items-center gap-2">
                            <span className={due > 0 ? 'text-red-600' : 'text-green-600'}>{fmt(due)}</span>
                            {isDelivered(job.status) && due > 0 && (
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleMarkPaid}>
                                    Mark Paid
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Parts used */}
            <div className="rounded-xl border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5" /> Parts Used
                    </h3>
                    {!isDelivered(job.status) && (
                        <Button
                            variant="ghost" size="sm" className="h-7 text-xs gap-1"
                            onClick={() => { setPartsAdvanceStatus(null); setPartsDialogOpen(true); }}
                        >
                            <Pencil className="w-3 h-3" /> {job.parts_used?.length ? 'Edit' : 'Add'}
                        </Button>
                    )}
                </div>
                {job.parts_used?.length > 0 ? (
                    job.parts_used.map((p, i) => (
                        <div key={i} className="flex justify-between text-sm py-1 border-b last:border-0">
                            <span>{p.product_name} × {p.quantity}</span>
                            <span className="font-medium">{fmt(p.quantity * p.unit_price)}</span>
                        </div>
                    ))
                ) : (
                    <p className="text-xs text-muted-foreground">No parts logged yet.</p>
                )}
            </div>

            <div className="flex gap-2 pb-4">
                <Button variant="outline" className="flex-1 gap-2" onClick={() => setEditOpen(true)}>
                    <Pencil className="w-4 h-4" /> Edit
                </Button>
                {canPrint && (
                    <Button className="flex-1 gap-2" onClick={() => setReceiptOpen(true)}>
                        <Printer className="w-4 h-4" /> Print Receipt
                    </Button>
                )}
            </div>

            <AlertDialog open={partsPromptOpen} onOpenChange={setPartsPromptOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Were any parts used?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Add them now so inventory and the final cost stay accurate, or skip and mark this job Ready for Delivery without parts.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={handleSkipParts}>Skip</AlertDialogCancel>
                        <AlertDialogAction onClick={handleAddParts}>Add Parts</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <CompletePaymentSheet
                job={job}
                open={paymentSheetOpen}
                onOpenChange={setPaymentSheetOpen}
                onConfirm={handleDeliveryConfirm}
                isPending={updateMutation.isPending}
            />

            <RepairDialog open={editOpen} onOpenChange={setEditOpen} jobToEdit={job} />

            <PartsEditorDialog
                job={job}
                open={partsDialogOpen}
                onOpenChange={setPartsDialogOpen}
                advanceStatus={partsAdvanceStatus}
            />

            <RepairReceipt
                open={receiptOpen}
                onOpenChange={setReceiptOpen}
                jobId={jobId}
            />
        </div>
    );
}
