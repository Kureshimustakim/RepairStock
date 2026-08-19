import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Truck } from 'lucide-react';
import { axiosInstance } from '../../../App';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

export default function SupplierPayableCard({ className }) {
    const navigate = useNavigate();

    const { data: suppliers = [], isLoading } = useQuery({
        queryKey: ['suppliers'],
        queryFn: async () => (await axiosInstance.get('/suppliers')).data
    });

    const payables = suppliers
        .filter((s) => s.outstanding_balance > 0)
        .sort((a, b) => b.outstanding_balance - a.outstanding_balance);

    const total = payables.reduce((sum, s) => sum + s.outstanding_balance, 0);

    return (
        <Card
            className={`cursor-pointer transition-shadow hover:shadow-md ${className || ''}`}
            onClick={() => navigate('/staff/reports?tab=outstanding')}
        >
            <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-teal-100">
                        <Truck className="h-5 w-5 text-teal-600" />
                    </div>
                    Supplier Payable
                </CardTitle>
                <CardDescription>Money you owe to suppliers.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-2">
                {isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading...</p>
                ) : payables.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No supplier payables right now.</p>
                ) : (
                    <>
                        <p className="text-3xl font-bold">
                            {fmt(total)} <span className="text-base font-normal text-muted-foreground">across {payables.length}</span>
                        </p>
                        <div className="space-y-1 pt-1">
                            {payables.slice(0, 4).map((s) => (
                                <div key={s.id} className="flex justify-between text-sm">
                                    <span className="truncate text-muted-foreground">{s.name}</span>
                                    <span className="font-semibold shrink-0 ml-2">{fmt(s.outstanding_balance)}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}
