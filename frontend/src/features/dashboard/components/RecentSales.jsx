import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '../../../components/ui/avatar';
import { useNavigate } from 'react-router-dom';

export default function RecentSales({ className, sales, loading }) {
    const navigate = useNavigate();

    const formatCurrency = (value) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    };

    return (
        <Card
            className={`cursor-pointer transition-shadow hover:shadow-md ${className || ''}`}
            onClick={() => navigate('/staff/sales')}
        >
            <CardHeader className="p-4 pb-2">
                <CardTitle>Recent Sales</CardTitle>
                <CardDescription>
                    Latest transactions from your store.
                </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-2">
                <div className="space-y-8">
                    {loading ? (
                        <p className="text-sm text-muted-foreground">Loading specific sales data...</p>
                    ) : sales?.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No recent sales found.</p>
                    ) : (
                        sales?.map((sale, i) => (
                            <div key={sale.id || i} className="flex items-center">
                                <Avatar className="h-9 w-9 shrink-0">
                                    <AvatarImage src={`https://ui-avatars.com/api/?name=${sale.customer_name}&background=random`} alt="Avatar" />
                                    <AvatarFallback>{sale.customer_name?.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <div className="ml-4 space-y-1 min-w-0">
                                    <p className="text-sm font-medium leading-none truncate">{sale.customer_name}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {sale.items?.length || 0} item(s)
                                    </p>
                                </div>
                                <div className="ml-auto pl-2 font-medium shrink-0">+{formatCurrency(sale.total || 0)}</div>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
