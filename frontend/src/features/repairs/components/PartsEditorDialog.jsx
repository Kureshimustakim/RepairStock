import { useEffect, useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2, Package, AlertTriangle } from 'lucide-react';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

// Focused dialog for the "what parts went in, what's the final cost" moment
// -- pulled out of the general Update Repair Job form so logging parts
// doesn't require scrolling past customer/device fields that aren't
// relevant at that point. Optionally advances status on save (used by the
// Ready for Delivery parts-used prompt) so it's a single action instead of
// save-parts-then-tap-the-status-pill-again.
export default function PartsEditorDialog({ open, onOpenChange, job, advanceStatus }) {
    const queryClient = useQueryClient();
    const [parts, setParts] = useState([]);
    const [finalAmount, setFinalAmount] = useState('');

    const { data: products = [] } = useQuery({
        queryKey: ['products'],
        queryFn: async () => (await axiosInstance.get('/products')).data,
        enabled: open,
    });

    useEffect(() => {
        if (open && job) {
            setParts(job.parts_used || []);
            setFinalAmount(String(job.actual_cost || job.cost_estimate || 0));
        }
    }, [open, job]);

    const addPart = () => setParts((prev) => [...prev, { product_id: '', product_name: '', quantity: 1, unit_price: 0 }]);
    const removePart = (idx) => setParts((prev) => prev.filter((_, i) => i !== idx));
    const updatePart = (idx, field, value) => {
        setParts((prev) => {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], [field]: value };
            if (field === 'product_id') {
                const product = products.find((p) => p.id === value);
                if (product) {
                    updated[idx].product_name = product.name;
                    updated[idx].unit_price = product.retail_price || 0;
                }
            }
            return updated;
        });
    };

    const mutation = useMutation({
        mutationFn: async () => {
            const payload = { parts_used: parts, actual_cost: parseFloat(finalAmount) || 0 };
            if (advanceStatus) payload.status = advanceStatus;
            await axiosInstance.put(`/repair-jobs/${job.job_id}`, payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['repair-jobs'] });
            queryClient.invalidateQueries({ queryKey: ['repair-jobs-counts'] });
            queryClient.invalidateQueries({ queryKey: ['repair-job', job.job_id] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
            toast.success(advanceStatus ? `Parts saved, marked ${advanceStatus}` : 'Parts updated');
            onOpenChange(false);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to save parts')),
    });

    if (!job) return null;

    const partsTotal = parts.reduce((sum, p) => sum + (p.quantity * p.unit_price || 0), 0);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Package className="w-4 h-4" /> Parts & Final Cost</DialogTitle>
                    <DialogDescription>
                        #{job.job_id} · {[job.device_brand, job.device_model].filter(Boolean).join(' ')}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Costing */}
                    <div className="rounded-lg border p-3 bg-muted/30 space-y-2">
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Estimate</span>
                            <span className="font-medium">{fmt(job.cost_estimate)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Advance received</span>
                            <span className="font-medium">{fmt(job.advance)}</span>
                        </div>
                        <div className="space-y-1 pt-1">
                            <Label>Final Amount (₹)</Label>
                            <Input type="number" min="0" value={finalAmount} onChange={(e) => setFinalAmount(e.target.value)} />
                        </div>
                    </div>

                    {/* Parts */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-sm">Parts Used</h4>
                            <Button type="button" variant="outline" size="sm" onClick={addPart} className="gap-1">
                                <Plus className="w-3 h-3" /> Add Part
                            </Button>
                        </div>
                        {parts.length === 0 && (
                            <p className="text-xs text-muted-foreground text-center py-3">No parts added</p>
                        )}
                        {parts.map((part, idx) => (
                            <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
                                <div className="col-span-2 sm:col-span-6">
                                    <Select value={part.product_id} onValueChange={(value) => updatePart(idx, 'product_id', value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select part…" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {products.map((p) => (
                                                <SelectItem key={p.id} value={p.id}>
                                                    {p.name}{p.quality ? ` (${p.quality})` : ''} — ₹{p.retail_price} · {p.current_stock} in stock
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="col-span-1 sm:col-span-2">
                                    <Input
                                        type="number" min="1"
                                        value={part.quantity}
                                        onChange={(e) => updatePart(idx, 'quantity', parseInt(e.target.value) || 1)}
                                        placeholder="Qty"
                                    />
                                </div>
                                <div className="col-span-1 sm:col-span-3">
                                    <Input
                                        type="number" min="0"
                                        value={part.unit_price}
                                        onChange={(e) => updatePart(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                                        placeholder="Price ₹"
                                    />
                                </div>
                                <div className="col-span-2 sm:col-span-1 flex justify-end">
                                    <Button type="button" variant="ghost" size="icon" onClick={() => removePart(idx)} className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                        {parts.length > 0 && (
                            <p className="text-xs text-right text-muted-foreground">Parts total: {fmt(partsTotal)}</p>
                        )}
                        {partsTotal > (job.cost_estimate || 0) && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-700">
                                    Parts cost ({fmt(partsTotal)}) is more than the original estimate ({fmt(job.cost_estimate)}) — you may want to adjust the Final Amount.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="w-full gap-2">
                    {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    {advanceStatus ? `Save & Mark ${advanceStatus}` : 'Save'}
                </Button>
            </DialogContent>
        </Dialog>
    );
}
