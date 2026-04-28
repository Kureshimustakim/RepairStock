import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Skeleton } from '../../../components/ui/skeleton';

export default function StatCard({ title, value, change, icon: Icon, type, loading }) {
    const formatValue = (val) => {
        if (type === 'currency') {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: 'INR',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
            }).format(val);
        }
        return new Intl.NumberFormat('en-IN').format(val);
    };

    if (loading) {
        return (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                        <Skeleton className="h-4 w-[100px]" />
                    </CardTitle>
                    <Skeleton className="h-4 w-4 rounded-full" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[60px] mb-1" />
                    <Skeleton className="h-3 w-[80px]" />
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="border border-slate-200 bg-white/90">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-900">
                    {title}
                </CardTitle>
                <Icon className="h-4 w-4 text-slate-500" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold text-slate-900">{formatValue(value)}</div>
                <p className="text-xs text-slate-500 flex items-center mt-1">
                    {change !== 0 && (
                        change > 0 ? (
                            <ArrowUpRight className="mr-1 h-3 w-3 text-emerald-500" />
                        ) : (
                            <ArrowDownRight className="mr-1 h-3 w-3 text-red-500" />
                        )
                    )}
                    <span className={change > 0 ? "text-emerald-500" : change < 0 ? "text-red-500" : "text-slate-500"}>
                        {Math.abs(change)}%
                    </span>
                    <span className="ml-1 text-slate-500">from last month</span>
                </p>
            </CardContent>
        </Card>
    );
}
