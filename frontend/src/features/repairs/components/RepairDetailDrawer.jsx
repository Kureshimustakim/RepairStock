import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter } from '../../../components/ui/drawer';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Separator } from '../../../components/ui/separator';
import { Phone, MessageCircle, Pencil, Printer, Smartphone, Package } from 'lucide-react';
import { buildBackendAssetUrl } from '../../../App';
import { getDeviceBrandStyle } from '../utils/deviceBrand';
import { AgeBadge } from './RepairKanban';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

export default function RepairDetailDrawer({ job, open, onOpenChange, onEdit, onPrintReceipt }) {
    if (!job) return null;

    const openWhatsApp = () => {
        const message = `Hi ${job.customer_name}, regarding your repair ticket ${job.job_id} for ${job.device_model}...`;
        const url = `https://wa.me/${(job.customer_phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    };

    const canPrint = job.status === 'Ready for Pickup' || job.status === 'Completed';
    const brandStyle = getDeviceBrandStyle(job.device_model);

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent className="max-h-[90vh]">
                <DrawerHeader className="text-left">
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
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <DrawerTitle>{job.device_model}</DrawerTitle>
                                {job.is_urgent && <Badge variant="destructive">Urgent</Badge>}
                            </div>
                            <DrawerDescription>
                                #{job.job_id}{job.imei ? ` · IMEI ${job.imei}` : ''}
                            </DrawerDescription>
                            <div className="mt-1">
                                <AgeBadge job={job} />
                            </div>
                        </div>
                    </div>
                </DrawerHeader>

                <div className="px-4 pb-4 space-y-4 overflow-y-auto">
                    {/* Customer */}
                    <div className="rounded-lg border p-3 bg-muted/30 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">{job.customer_name}</p>
                            <p className="text-xs text-muted-foreground truncate">{job.customer_phone}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            {job.customer_phone && (
                                <>
                                    <Button size="icon" variant="outline" className="h-9 w-9" asChild>
                                        <a href={`tel:${job.customer_phone}`} title="Call customer">
                                            <Phone className="w-4 h-4" />
                                        </a>
                                    </Button>
                                    <Button size="icon" variant="outline" className="h-9 w-9 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={openWhatsApp} title="Message on WhatsApp">
                                        <MessageCircle className="w-4 h-4" />
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Problem + notes */}
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">Problem</p>
                        <p className="text-sm">{job.problem}</p>
                        {job.notes && (
                            <>
                                <p className="text-xs font-semibold uppercase text-muted-foreground pt-2">Notes</p>
                                <p className="text-sm text-muted-foreground">{job.notes}</p>
                            </>
                        )}
                    </div>

                    {/* Parts used */}
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1">
                            <Package className="w-3 h-3" /> Parts Used
                        </p>
                        {job.parts_used?.length > 0 ? (
                            job.parts_used.map((p, i) => (
                                <div key={i} className="flex justify-between text-sm py-1 border-b last:border-0">
                                    <span>{p.product_name} × {p.quantity}</span>
                                    <span className="font-medium">{fmt(p.quantity * p.unit_price)}</span>
                                </div>
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground">No parts used</p>
                        )}
                    </div>

                    <Separator />

                    {/* Cost + payment */}
                    <div className="flex items-center justify-between">
                        <span className="font-bold text-lg text-primary">{fmt(job.actual_cost || job.cost_estimate)}</span>
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${job.payment_status === 'Paid'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-600'
                            }`}>
                            {job.payment_status || 'Unpaid'}
                        </span>
                    </div>

                    {/* Timeline */}
                    <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>Created: {new Date(job.created_at).toLocaleString()}</p>
                        {job.completed_at && <p>Completed: {new Date(job.completed_at).toLocaleString()}</p>}
                    </div>
                </div>

                <DrawerFooter className="flex-row gap-2 pt-0">
                    <Button variant="outline" className="flex-1 gap-2" onClick={() => onEdit(job)}>
                        <Pencil className="w-4 h-4" /> Edit
                    </Button>
                    {canPrint && (
                        <Button className="flex-1 gap-2" onClick={() => onPrintReceipt(job)}>
                            <Printer className="w-4 h-4" /> Print Receipt
                        </Button>
                    )}
                </DrawerFooter>
            </DrawerContent>
        </Drawer>
    );
}
