import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { toast } from 'sonner';
import { Loader2, Package } from 'lucide-react';

const REASONS = ['Damaged', 'Lost', 'Correction', 'Opening Stock', 'Found', 'Return', 'Other'];

export default function StockAdjustDialog({ open, onOpenChange, product }) {
    const queryClient = useQueryClient();
    const { register, handleSubmit, reset, setValue, watch } = useForm({
        defaultValues: { quantity: '', reason: '', notes: '', brand: '' }
    });

    const reason = watch('reason');

    const mutation = useMutation({
        mutationFn: async (data) => {
            await axiosInstance.post(`/products/${product.id}/adjust-stock`, {
                quantity: parseInt(data.quantity),
                reason: data.reason,
                notes: data.notes || null,
                brand: data.brand || null,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            toast.success('Stock adjusted successfully');
            reset();
            onOpenChange(false);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to adjust stock')),
    });

    if (!product) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[420px]">
                <DialogHeader>
                    <DialogTitle>Adjust Stock</DialogTitle>
                </DialogHeader>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border">
                    <Package className="w-5 h-5 text-blue-500" />
                    <div>
                        <p className="font-semibold text-sm">{product.name}</p>
                        <p className="text-xs text-gray-500">Current Stock: <span className="font-bold">{product.current_stock}</span></p>
                    </div>
                </div>

                <form onSubmit={handleSubmit(mutation.mutate)} className="space-y-4 mt-2">
                    <div className="space-y-2">
                        <Label>Quantity (+add / -remove)</Label>
                        <Input
                            type="number"
                            placeholder="e.g. 5 or -3"
                            {...register('quantity', { required: true })}
                        />
                        <p className="text-xs text-gray-500">Positive to add, negative to remove</p>
                    </div>

                    <div className="space-y-2">
                        <Label>Reason</Label>
                        <Select value={reason} onValueChange={(v) => setValue('reason', v)}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select reason" />
                            </SelectTrigger>
                            <SelectContent>
                                {REASONS.map(r => (
                                    <SelectItem key={r} value={r}>{r}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Brand (optional, e.g. Mercury)</Label>
                        <Input placeholder="Only relevant when adding stock" {...register('brand')} />
                    </div>

                    <div className="space-y-2">
                        <Label>Notes (optional)</Label>
                        <Input placeholder="Additional details..." {...register('notes')} />
                    </div>

                    <Button type="submit" className="w-full" disabled={mutation.isPending || !reason}>
                        {mutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Adjust Stock
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
