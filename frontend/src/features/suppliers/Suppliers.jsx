import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { Card, CardContent } from '../../components/ui/card';
import StatTile from '../../components/StatTile';
import { Input } from '../../components/ui/input';
import ListSkeleton from '../../components/ListSkeleton';
import {
    Search,
    Truck,
    Phone,
    TrendingUp,
    IndianRupee,
} from 'lucide-react';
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
import SupplierDialog from './components/SupplierDialog';
import SupplierViewDialog from './components/SupplierViewDialog';
import { toast } from 'sonner';

export default function Suppliers() {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const queryClient = useQueryClient();

    const { data: suppliers = [], isLoading } = useQuery({
        queryKey: ['suppliers'],
        queryFn: async () => (await axiosInstance.get('/suppliers')).data
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => await axiosInstance.delete(`/suppliers/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            toast.success('Supplier deleted');
        },
        onError: () => toast.error('Failed to delete supplier')
    });

    const confirmDelete = () => {
        if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        setDeleteTarget(null);
    };

    const handleEdit = (supplier) => {
        setEditingSupplier(supplier);
        setDialogOpen(true);
    };

    const openWhatsApp = (phone, name) => {
        const message = `Hello ${name}, regarding our recent order...`;
        const url = `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    };

    const filteredSuppliers = suppliers.filter(s =>
        (s.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.phone || '').includes(searchQuery)
    );

    const stats = {
        total: suppliers.length,
        supplied: suppliers.reduce((acc, s) => acc + (s.total_supplied || 0), 0),
        outstanding: suppliers.reduce((acc, s) => acc + (s.outstanding_balance || 0), 0)
    };

    if (isLoading) return <ListSkeleton />;

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="grid grid-cols-3 gap-2">
                <StatTile compact label="Total Suppliers" value={stats.total} icon={Truck} color="amber" />
                <StatTile compact label="Total Supplied" value={`₹${stats.supplied.toLocaleString('en-IN')}`} icon={TrendingUp} color="green" />
                <StatTile compact label="Outstanding" value={`₹${stats.outstanding.toLocaleString('en-IN')}`} icon={IndianRupee} color="red" />
            </div>

            <div className="relative bg-card p-4 rounded-lg border">
                <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                    placeholder="Search by name or phone..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredSuppliers.map((supplier) => (
                    <Card
                        key={supplier.id}
                        className="group hover:shadow-lg transition-all border-amber-500/10 hover:border-amber-500/30 cursor-pointer"
                        onClick={() => setSelectedSupplier(supplier)}
                    >
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-lg shrink-0">
                                    {supplier.name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-bold text-base leading-tight truncate">{supplier.name}</h3>
                                    <div className="flex items-center text-sm text-muted-foreground gap-1">
                                        <Phone className="w-3 h-3 shrink-0" /> <span className="truncate">{supplier.phone}</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {filteredSuppliers.length === 0 && (
                    <div className="col-span-full text-center py-10 text-muted-foreground">
                        No suppliers found.
                    </div>
                )}
            </div>

            <SupplierDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                supplier={editingSupplier}
            />

            <SupplierViewDialog
                // Hidden (not unmounted) while the Edit dialog is on top, so
                // closing Edit -- via Cancel or a successful Save -- reveals
                // this again instead of dumping the user back on the plain
                // list. Looked up fresh from the cache (not the captured
                // click-time object) so a save's new values show immediately.
                open={!!selectedSupplier && !dialogOpen}
                onOpenChange={(open) => { if (!open) setSelectedSupplier(null); }}
                supplier={selectedSupplier ? suppliers.find((s) => s.id === selectedSupplier.id) || selectedSupplier : null}
                onEdit={() => handleEdit(selectedSupplier)}
                onDelete={() => { setDeleteTarget(selectedSupplier); setSelectedSupplier(null); }}
                onChat={() => openWhatsApp(selectedSupplier.phone, selectedSupplier.name)}
            />

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Supplier</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete <strong>{deleteTarget?.name}</strong>. This cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600"
                            onClick={confirmDelete}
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
