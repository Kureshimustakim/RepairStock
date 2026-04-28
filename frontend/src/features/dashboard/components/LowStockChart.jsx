import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

export default function LowStockChart({ className, products }) {
    const data = products && products.length > 0 ? products.reduce((acc, product) => {
        const existing = acc.find(item => item.name === product.category);
        if (existing) {
            existing.value += 1;
        } else {
            acc.push({ name: product.category, value: 1 });
        }
        return acc;
    }, []) : [
        { name: 'Screens', value: 4 },
        { name: 'Batteries', value: 3 },
        { name: 'Charging', value: 2 },
        { name: 'Covers', value: 1 },
    ];

    const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f97316', '#eab308'];

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle>Inventory Health</CardTitle>
                <CardDescription>
                    Low stock distribution by category.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={100}
                                paddingAngle={5}
                                dataKey="value"
                            >
                                {data.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />
                                ))}
                            </Pie>
                            <Tooltip
                                contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                                itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    );
}
