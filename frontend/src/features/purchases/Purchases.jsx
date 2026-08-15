import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Plus, Search, ShoppingBag, Truck } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Card, CardContent } from '../../components/ui/card';
import PurchaseList from './components/PurchaseList';
import PurchaseDialog from './components/PurchaseDialog';
import PurchaseViewDialog from './components/PurchaseViewDialog';

export default function Purchases() {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPurchase, setEditingPurchase] = useState(null);
    const [selectedPurchase, setSelectedPurchase] = useState(null);

    const { data: purchases = [], isLoading } = useQuery({
        queryKey: ['purchases'],
        queryFn: async () => (await axiosInstance.get('/purchases')).data
    });

    const filteredPurchases = purchases.filter(p =>
        (p.supplier_name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const stats = {
        total: purchases.length,
        amount: purchases.reduce((sum, p) => sum + p.total, 0),
        due: purchases.reduce((sum, p) => sum + p.due_amount, 0),
    };

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">Purchases</h1>
                    <p className="text-muted-foreground">Manage inventory procurement</p>
                </div>
                <Button onClick={() => setDialogOpen(true)} className="gap-2 shadow-lg">
                    <Plus className="w-4 h-4" /> New Purchase
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Orders</p>
                            <h3 className="text-2xl font-bold">{stats.total}</h3>
                        </div>
                        <div className="p-3 bg-primary/10 rounded-full text-primary">
                            <ShoppingBag className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Value</p>
                            <h3 className="text-2xl font-bold text-primary">
                                ₹{stats.amount.toLocaleString('en-IN')}
                            </h3>
                        </div>
                        <div className="p-3 bg-indigo-100 rounded-full text-indigo-600">
                            <Truck className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Outstanding Dues</p>
                            <h3 className="text-2xl font-bold text-red-500">
                                ₹{stats.due.toLocaleString('en-IN')}
                            </h3>
                        </div>
                        <div className="p-3 bg-red-100 rounded-full text-red-600">
                            <ShoppingBag className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="flex items-center bg-card p-4 rounded-lg border gap-4">
                <Search className="w-5 h-5 text-muted-foreground" />
                <Input
                    placeholder="Search purchases by supplier..."
                    className="border-0 focus-visible:ring-0 px-0 h-auto text-base"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <PurchaseList
                purchases={filteredPurchases}
                loading={isLoading}
                onViewPurchase={(p) => setSelectedPurchase(p)}
                onEditPurchase={(p) => { setEditingPurchase(p); setDialogOpen(true); }}
            />

            <PurchaseDialog
                open={dialogOpen}
                onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingPurchase(null); }}
                purchase={editingPurchase}
            />

            <PurchaseViewDialog
                open={!!selectedPurchase}
                onOpenChange={(open) => { if (!open) setSelectedPurchase(null); }}
                purchase={selectedPurchase}
            />
        </div>
    );
}
