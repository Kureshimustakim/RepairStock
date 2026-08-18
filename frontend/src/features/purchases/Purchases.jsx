import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/button';
import { Plus, Search, ShoppingBag, Truck } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { toast } from 'sonner';
import StatTile from '../../components/StatTile';
import PurchaseList from './components/PurchaseList';
import PurchaseDialog from './components/PurchaseDialog';
import PurchaseViewDialog from './components/PurchaseViewDialog';

export default function Purchases() {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPurchase, setEditingPurchase] = useState(null);
    const [selectedPurchase, setSelectedPurchase] = useState(null);
    const [prefillProductId, setPrefillProductId] = useState(null);
    const queryClient = useQueryClient();

    // Lets Dashboard's Quick Actions jump straight into the Add dialog, and
    // Low Stock Alerts' "Reorder" shortcut pre-fill a starting line item
    useEffect(() => {
        if (location.state?.autoOpen) {
            setPrefillProductId(location.state.prefillProductId || null);
            setDialogOpen(true);
            navigate(location.pathname, { replace: true, state: {} });
        }
    }, [location.state]);

    const { data: purchases = [], isLoading } = useQuery({
        queryKey: ['purchases'],
        queryFn: async () => (await axiosInstance.get('/purchases')).data
    });

    const deleteMutation = useMutation({
        mutationFn: async (purchaseId) => await axiosInstance.delete(`/purchases/${purchaseId}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success('Purchase deleted — stock and balance reversed');
            setSelectedPurchase(null);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete purchase')),
    });

    const handleDeletePurchase = (purchase) => {
        if (window.confirm(`Delete purchase from "${purchase.supplier_name}" for ₹${purchase.total}? This will reverse stock and supplier balance.`)) {
            deleteMutation.mutate(purchase.id);
        }
    };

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
                <StatTile label="Total Orders" value={stats.total} icon={ShoppingBag} color="primary" />
                <StatTile label="Total Value" value={`₹${stats.amount.toLocaleString('en-IN')}`} icon={Truck} color="indigo" />
                <StatTile label="Outstanding Dues" value={`₹${stats.due.toLocaleString('en-IN')}`} icon={ShoppingBag} color="red" />
            </div>

            <div className="relative bg-card p-4 rounded-lg border">
                <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                    placeholder="Search purchases by supplier..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <PurchaseList
                purchases={filteredPurchases}
                loading={isLoading}
                onViewPurchase={(p) => setSelectedPurchase(p)}
            />

            <PurchaseDialog
                open={dialogOpen}
                onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingPurchase(null); setPrefillProductId(null); } }}
                purchase={editingPurchase}
                prefillProductId={prefillProductId}
            />

            <PurchaseViewDialog
                open={!!selectedPurchase}
                onOpenChange={(open) => { if (!open) setSelectedPurchase(null); }}
                purchase={selectedPurchase}
                onEdit={() => { setEditingPurchase(selectedPurchase); setDialogOpen(true); setSelectedPurchase(null); }}
                onDeletePurchase={() => handleDeletePurchase(selectedPurchase)}
            />
        </div>
    );
}
