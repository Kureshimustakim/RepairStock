import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function SalesTrendChart({ className, userSales }) {
    // Process data for charts - mock data if empty for visualization
    const data = userSales && userSales.length > 0 ? userSales.map(sale => ({
        name: sale.created_at ? new Date(sale.created_at).toLocaleDateString() : 'N/A',
        amount: sale.total_amount || 0,
    })).reverse() : [
        { name: 'Mon', amount: 4000 },
        { name: 'Tue', amount: 3000 },
        { name: 'Wed', amount: 2000 },
        { name: 'Thu', amount: 2780 },
        { name: 'Fri', amount: 1890 },
        { name: 'Sat', amount: 2390 },
        { name: 'Sun', amount: 3490 },
    ];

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
                </div>
            </CardContent>
        </Card>
    );
}
