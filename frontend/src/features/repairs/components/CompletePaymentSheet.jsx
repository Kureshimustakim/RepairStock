import { useEffect, useState } from 'react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter } from '../../../components/ui/drawer';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Loader2 } from 'lucide-react';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

const PAYMENT_METHODS = [
    { value: 'cash', label: 'Cash' },
    { value: 'upi', label: 'UPI' },
    { value: 'card', label: 'Card' },
];

export default function CompletePaymentSheet({ job, open, onOpenChange, onConfirm, isPending }) {
    const [finalAmount, setFinalAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('cash');

    useEffect(() => {
        if (open && job) {
            setFinalAmount(String(job.actual_cost || job.cost_estimate || 0));
            setPaymentMethod('cash');
        }
    }, [open, job]);

    if (!job) return null;

    const advance = job.advance || 0;
    const finalNum = parseFloat(finalAmount) || 0;
    const balanceDue = Math.max(0, finalNum - advance);

    const handleConfirm = () => {
        onConfirm({
            status: 'Delivered',
            actual_cost: finalNum,
            payment_status: 'Paid',
            payment_method: paymentMethod,
        });
    };

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent>
                <DrawerHeader className="text-left">
                    <DrawerTitle>Complete & Collect Payment</DrawerTitle>
                    <DrawerDescription>#{job.job_id}</DrawerDescription>
                </DrawerHeader>

                <div className="px-4 pb-4 space-y-4">
                    <div className="space-y-2">
                        <Label>Final Amount (₹)</Label>
                        <Input
                            type="number"
                            min="0"
                            value={finalAmount}
                            onChange={(e) => setFinalAmount(e.target.value)}
                        />
                    </div>

                    <div className="rounded-lg border p-3 bg-muted/30 space-y-1.5 text-sm">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Advance already received</span>
                            <span className="font-medium">{fmt(advance)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-base pt-1 border-t">
                            <span>Balance Due</span>
                            <span className="text-primary">{fmt(balanceDue)}</span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Payment Method</Label>
                        <div className="grid grid-cols-3 gap-2">
                            {PAYMENT_METHODS.map((m) => (
                                <button
                                    key={m.value}
                                    type="button"
                                    onClick={() => setPaymentMethod(m.value)}
                                    className={`py-2 text-sm font-semibold rounded-lg border transition-all ${paymentMethod === m.value
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300'
                                        }`}
                                >
                                    {m.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <DrawerFooter className="pt-0">
                    <Button onClick={handleConfirm} disabled={isPending} className="gap-2">
                        {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                        Mark Delivered
                    </Button>
                </DrawerFooter>
            </DrawerContent>
        </Drawer>
    );
}
