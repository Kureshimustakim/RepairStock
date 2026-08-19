import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { TrendingUp } from 'lucide-react';
import { axiosInstance } from '../../../App';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;
const COUNTED_STATUSES = ['Approved', 'Shipped', 'Delivered'];

export default function WholesaleSalesCard({ className }) {
    const navigate = useNavigate();

    const { data: orders = [], isLoading } = useQuery({
        queryKey: ['retailer-orders-all'],
        queryFn: async () => (await axiosInstance.get('/orders/all')).data
    });

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);

    const thisWeek = orders.filter((o) =>
        COUNTED_STATUSES.includes(o.status) && new Date(o.created_at) >= weekStart
    );
    const total = thisWeek.reduce((sum, o) => sum + (o.total || 0), 0);

    return (
        <Card
            className={`cursor-pointer transition-shadow hover:shadow-md ${className || ''}`}
            onClick={() => navigate('/staff/reports?tab=sales')}
        >
            <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-rose-100">
                        <TrendingUp className="h-5 w-5 text-rose-600" />
                    </div>
                    Wholesale Sales · Week
                </CardTitle>
                <CardDescription>Retailer orders, last 7 days.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
                {isLoading ? (
                    <p className="text-sm text-muted-foreground">Loading...</p>
                ) : (
                    <p className="text-3xl font-bold">
                        {fmt(total)} <span className="text-base font-normal text-muted-foreground">· {thisWeek.length} orders</span>
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
