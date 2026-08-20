import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { Search, ShoppingBag, Truck } from 'lucide-react';
import { Input } from '../../components/ui/input';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '../../components/ui/alert-dialog';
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
    const [prefillSupplierId, setPrefillSupplierId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const queryClient = useQueryClient();

    // Lets the layout's context-aware FAB open the Add dialog without navigating
    useEffect(() => {
        const handler = () => setDialogOpen(true);
        window.addEventListener('repairstock:new-purchase', handler);
        return () => window.removeEventListener('repairstock:new-purchase', handler);
    }, []);

    // Lets Dashboard's Quick Actions jump straight into the Add dialog, and
    // Low Stock Alerts' "Reorder" shortcut pre-fill a starting line item
    useEffect(() => {
        if (location.state?.autoOpen) {
            setPrefillProductId(location.state.prefillProductId || null);
            setPrefillSupplierId(location.state.prefillSupplierId || null);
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
            setDeleteTarget(null);
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete purchase')),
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
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Purchases</h1>
                <p className="text-muted-foreground">Manage inventory procurement</p>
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
                onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditingPurchase(null); setPrefillProductId(null); setPrefillSupplierId(null); } }}
                purchase={editingPurchase}
                prefillProductId={prefillProductId}
                prefillSupplierId={prefillSupplierId}
            />

            <PurchaseViewDialog
                open={!!selectedPurchase}
                onOpenChange={(open) => { if (!open) setSelectedPurchase(null); }}
                purchase={selectedPurchase}
                onEdit={() => { setEditingPurchase(selectedPurchase); setDialogOpen(true); setSelectedPurchase(null); }}
                onDeletePurchase={() => { setDeleteTarget(selectedPurchase); setSelectedPurchase(null); }}
            />

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Purchase</AlertDialogTitle>
                        <AlertDialogDescription>
                            Delete purchase from <strong>{deleteTarget?.supplier_name}</strong> for <strong>₹{deleteTarget?.total}</strong>?
                            This will reverse stock and supplier balance.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={() => deleteMutation.mutate(deleteTarget.id)}
                            disabled={deleteMutation.isPending}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
