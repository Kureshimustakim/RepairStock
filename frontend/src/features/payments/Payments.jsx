import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus, Search, TrendingUp, TrendingDown } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Card, CardContent } from '../../components/ui/card';
import PaymentList from './components/PaymentList';
import PaymentDialog from './components/PaymentDialog';

export default function Payments() {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);

    const { data: payments = [], isLoading } = useQuery({
        queryKey: ['payments'],
        queryFn: async () => (await axiosInstance.get('/payments')).data
    });

    const filteredPayments = payments.filter(p =>
        (p.entity_name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const stats = {
        received: payments.filter(p => p.entity_type === 'customer').reduce((sum, p) => sum + p.amount, 0),
        paid: payments.filter(p => p.entity_type === 'supplier').reduce((sum, p) => sum + p.amount, 0),
    };

    // Group payments by entity for breakdown
    const entityBreakdown = payments.reduce((acc, p) => {
        const key = `${p.entity_type}:${p.entity_id}`;
        if (!acc[key]) {
            acc[key] = { entity_name: p.entity_name, entity_type: p.entity_type, total: 0, count: 0 };
        }
        acc[key].total += p.amount;
        acc[key].count += 1;
        return acc;
    }, {});

    const topCustomerPayments = Object.values(entityBreakdown)
        .filter(e => e.entity_type === 'customer')
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    const topSupplierPayments = Object.values(entityBreakdown)
        .filter(e => e.entity_type === 'supplier')
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Payments</h1>
                    <p className="text-muted-foreground">Track financial transactions</p>
                </div>
                <Button onClick={() => setDialogOpen(true)} className="gap-2 shadow-lg">
                    <Plus className="w-4 h-4" /> Record Payment
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Received</p>
                            <h3 className="text-2xl font-bold text-green-600">
                                ₹{stats.received.toLocaleString('en-IN')}
                            </h3>
                        </div>
                        <div className="p-3 bg-green-100 rounded-full text-green-600">
                            <TrendingUp className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Paid</p>
                            <h3 className="text-2xl font-bold text-red-500">
                                ₹{stats.paid.toLocaleString('en-IN')}
                            </h3>
                        </div>
                        <div className="p-3 bg-red-100 rounded-full text-red-600">
                            <TrendingDown className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Per-entity breakdown */}
            {payments.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {topCustomerPayments.length > 0 && (
                        <Card>
                            <CardContent className="p-4">
                                <h4 className="text-sm font-semibold text-muted-foreground mb-3">Top Customer Payments</h4>
                                <div className="space-y-2">
                                    {topCustomerPayments.map((e, i) => (
                                        <div key={i} className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate mr-2">{e.entity_name}</span>
                                            <span className="text-green-600 font-semibold whitespace-nowrap">
                                                ₹{e.total.toLocaleString('en-IN')} ({e.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                    {topSupplierPayments.length > 0 && (
                        <Card>
                            <CardContent className="p-4">
                                <h4 className="text-sm font-semibold text-muted-foreground mb-3">Top Supplier Payments</h4>
                                <div className="space-y-2">
                                    {topSupplierPayments.map((e, i) => (
                                        <div key={i} className="flex items-center justify-between text-sm">
                                            <span className="font-medium truncate mr-2">{e.entity_name}</span>
                                            <span className="text-red-500 font-semibold whitespace-nowrap">
                                                ₹{e.total.toLocaleString('en-IN')} ({e.count})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            <div className="flex items-center bg-card p-4 rounded-lg border gap-4">
                <Search className="w-5 h-5 text-muted-foreground" />
                <Input
                    placeholder="Search transactions..."
                    className="border-0 focus-visible:ring-0 px-0 h-auto text-base"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <PaymentList payments={filteredPayments} loading={isLoading} />

            <PaymentDialog open={dialogOpen} onOpenChange={setDialogOpen} />
        </div>
    );
}
