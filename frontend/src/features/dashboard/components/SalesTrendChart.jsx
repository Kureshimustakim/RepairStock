import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';

export default function SalesTrendChart({ className, userSales }) {
    const hasData = userSales && userSales.length > 0;
    const data = hasData ? userSales.map(sale => ({
        name: sale.created_at ? new Date(sale.created_at).toLocaleDateString() : 'N/A',
        amount: sale.total_amount || 0,
    })).reverse() : [];

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>Sales Trend</CardTitle>
                <CardDescription>
                    Revenue over the last period.
                </CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
                <div className="h-[300px] w-full">
                    {!hasData ? (
                        <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
                            <TrendingUp className="h-8 w-8" />
                            <p className="text-sm">No sales yet</p>
                        </div>
                    ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data}>
                            <defs>
                                <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
                            <XAxis
                                dataKey="name"
                                stroke="#888888"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                            />
                            <YAxis
                                stroke="#888888"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={(val) => `₹${val}`}
                            />
                            <Tooltip
                                contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                                itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                            />
                            <Area
                                type="monotone"
                                dataKey="amount"
                                stroke="#6366f1"
                                fillOpacity={1}
                                fill="url(#colorAmount)"
                                strokeWidth={2}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
