import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { BookOpen } from 'lucide-react';
import { axiosInstance } from '../../../App';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

export default function RetailerDuesCard({ className }) {
    const navigate = useNavigate();

    const { data: customers = [], isLoading } = useQuery({
        queryKey: ['customers'],
        queryFn: async () => (await axiosInstance.get('/customers')).data
    });

    const retailerDues = customers
        .filter((c) => c.customer_type === 'retailer' && c.outstanding_balance > 0)
        .sort((a, b) => b.outstanding_balance - a.outstanding_balance);

    const total = retailerDues.reduce((sum, c) => sum + c.outstanding_balance, 0);

    return (
        <Card
            className={`cursor-pointer transition-shadow hover:shadow-md bg-gradient-to-br from-indigo-600 to-indigo-800 text-white border-none ${className || ''}`}
            onClick={() => navigate('/staff/reports?tab=outstanding')}
        >
            <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2 text-white">
                    <BookOpen className="h-5 w-5" />
                    Retailer Dues
                </CardTitle>
                <CardDescription className="text-indigo-100">Money owed to you by retailers.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2 space-y-2">
                {isLoading ? (
                    <p className="text-sm text-indigo-100">Loading...</p>
                ) : retailerDues.length === 0 ? (
                    <p className="text-sm text-indigo-100">No retailer dues right now.</p>
                ) : (
                    <>
                        <p className="text-3xl font-bold">
                            {fmt(total)} <span className="text-base font-normal text-indigo-200">across {retailerDues.length}</span>
                        </p>
                        <div className="space-y-1 pt-1">
                            {retailerDues.slice(0, 4).map((c) => (
                                <div key={c.id} className="flex justify-between text-sm">
                                    <span className="truncate text-indigo-100">{c.name}</span>
                                    <span className="font-semibold shrink-0 ml-2">{fmt(c.outstanding_balance)}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}
