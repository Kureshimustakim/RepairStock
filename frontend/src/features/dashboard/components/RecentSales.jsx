import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

export default function RecentSales({ className, sales, loading }) {
    const formatCurrency = (value) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    };

    return (
        <Card className={className}>
            <CardHeader className="flex flex-col items-start gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="grid gap-2">
                    <CardTitle>Recent Sales</CardTitle>
                    <CardDescription>
                        Latest transactions from your store.
                    </CardDescription>
                </div>
                <Button asChild size="sm" className="lg:ml-auto gap-1">
                    <Link to="/staff/sales">
                        View All <ArrowUpRight className="h-4 w-4" />
                    </Link>
                </Button>
            </CardHeader>
            <CardContent>
                <div className="space-y-8">
                    {loading ? (
                        <p className="text-sm text-muted-foreground">Loading specific sales data...</p>
                    ) : sales?.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No recent sales found.</p>
                    ) : (
                        sales?.map((sale, i) => (
                            <div key={sale.id || i} className="flex items-center">
                                <Avatar className="h-9 w-9">
                                    <AvatarImage src={`https://ui-avatars.com/api/?name=${sale.customer_name}&background=random`} alt="Avatar" />
                                    <AvatarFallback>{sale.customer_name?.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <div className="ml-4 space-y-1">
                                    <p className="text-sm font-medium leading-none">{sale.customer_name}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {sale.items?.length || 0} item(s)
                                    </p>
                                </div>
                                <div className="ml-auto font-medium">+{formatCurrency(sale.total || 0)}</div>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
