import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { getErrorMessage } from '../../utils/errors';
import { Card, CardContent } from '../../components/ui/card';
import StatTile from '../../components/StatTile';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import ListSkeleton from '../../components/ListSkeleton';
import { exportCsv } from '../../utils/csvExport';
import {
    Search,
    Download,
    Users,
    Phone,
    TrendingUp,
    IndianRupee,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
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
import CustomerDialog from './components/CustomerDialog';
import CustomerViewDialog from './components/CustomerViewDialog';
import { toast } from 'sonner';

export default function Customers({ typeFilter = 'all' }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [portalDialogCustomer, setPortalDialogCustomer] = useState(null);
    const [portalUsername, setPortalUsername] = useState('');
    const [portalPassword, setPortalPassword] = useState('');
    const queryClient = useQueryClient();

    const { data: customers = [], isLoading } = useQuery({
        queryKey: ['customers'],
        queryFn: async () => (await axiosInstance.get('/customers')).data
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => await axiosInstance.delete(`/customers/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success('Customer deleted');
        },
        onError: () => toast.error('Failed to delete customer')
    });

    const confirmDelete = () => {
        if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        setDeleteTarget(null);
    };

    const portalMutation = useMutation({
        mutationFn: async ({ customerId, username, password }) => {
            await axiosInstance.post(`/customers/${customerId}/portal-access`, { username, password });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            toast.success('Portal access created!');
            setPortalDialogCustomer(null);
            setPortalUsername('');
            setPortalPassword('');
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Failed to create portal access')),
    });

    const handleEdit = (customer) => {
        setEditingCustomer(customer);
        setDialogOpen(true);
    };

    const openWhatsApp = (phone, name) => {
        const message = `Hello ${name}, thank you for being part of our network!`;
        const url = `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    };

    const typeFilteredCustomers = customers.filter(c => {
        if (typeFilter === 'all') return true;
        if (typeFilter === 'retailer') return c.customer_type === 'retailer';
        return c.customer_type !== 'retailer';
    });

    const filteredCustomers = typeFilteredCustomers.filter(c =>
        (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone || '').includes(searchQuery)
    );

    const isRetailerView = typeFilter === 'retailer';

    const handleExport = async () => {
        const rows = filteredCustomers.map((c) => [
            c.name, c.phone, c.email, c.address, c.customer_type,
            c.total_purchases, c.outstanding_balance,
        ]);
        await exportCsv(
            ['Name', 'Phone', 'Email', 'Address', 'Type', 'Total Purchases', 'Outstanding Balance'],
            rows,
            isRetailerView ? 'retailers_export' : 'customers_export'
        );
    };

    const stats = {
        total: typeFilteredCustomers.length,
        purchases: typeFilteredCustomers.reduce((acc, c) => acc + (c.total_purchases || 0), 0),
        outstanding: typeFilteredCustomers.reduce((acc, c) => acc + (c.outstanding_balance || 0), 0)
    };

    if (isLoading) return <ListSkeleton />;

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatTile label={isRetailerView ? 'Total Retailer' : 'Total Customers'} value={stats.total} icon={Users} color="primary" />
                <StatTile label="Total Purchases" value={`₹${stats.purchases.toLocaleString('en-IN')}`} icon={TrendingUp} color="green" />
                <StatTile label="Outstanding" value={`₹${stats.outstanding.toLocaleString('en-IN')}`} icon={IndianRupee} color="red" />
            </div>

            <div className="flex gap-2">
                <div className="relative bg-card p-4 rounded-lg border flex-1">
                    <Search className="absolute left-7 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                        placeholder="Search by name or phone..."
                        className="pl-9"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <Button variant="outline" onClick={handleExport} className="shrink-0" aria-label="Export CSV" title="Export CSV">
                    <Download className="w-4 h-4" />
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCustomers.map((customer) => (
                    <Card
                        key={customer.id}
                        className="group hover:shadow-lg transition-all cursor-pointer"
                        onClick={() => setSelectedCustomer(customer)}
                    >
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg shrink-0">
                                    {customer.name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-base leading-tight truncate">{customer.name}</h3>
                                        {customer.customer_type === 'retailer' && (
                                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-100 text-blue-700 rounded-full shrink-0">Retailer</span>
                                        )}
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-1">
                                        <Phone className="w-3 h-3 shrink-0" /> <span className="truncate">{customer.phone}</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {filteredCustomers.length === 0 && (
                    <div className="col-span-full text-center py-10 text-muted-foreground">
                        No customers found.
                    </div>
                )}
            </div>

            <CustomerDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                customer={editingCustomer}
            />

            <CustomerViewDialog
                // Hidden (not unmounted) while the Edit dialog is on top, so
                // closing Edit -- via Cancel or a successful Save -- reveals
                // this again instead of dumping the user back on the plain
                // list. Looked up fresh from the cache (not the captured
                // click-time object) so a save's new values show immediately.
                open={!!selectedCustomer && !dialogOpen}
                onOpenChange={(open) => { if (!open) setSelectedCustomer(null); }}
                customer={selectedCustomer ? customers.find((c) => c.id === selectedCustomer.id) || selectedCustomer : null}
                onEdit={() => handleEdit(selectedCustomer)}
                onDelete={() => { setDeleteTarget(selectedCustomer); setSelectedCustomer(null); }}
                onChat={() => openWhatsApp(selectedCustomer.phone, selectedCustomer.name)}
                onGiveAccess={() => { setPortalDialogCustomer(selectedCustomer); setSelectedCustomer(null); }}
            />

            {/* Portal Access Dialog */}
            <Dialog open={!!portalDialogCustomer} onOpenChange={(open) => { if (!open) setPortalDialogCustomer(null); }}>
                <DialogContent className="sm:max-w-[400px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Give Portal Access</DialogTitle>
                    </DialogHeader>
                    <p className="text-sm text-gray-500 mb-4">
                        Create a login for <strong>{portalDialogCustomer?.name}</strong> to access the Retailer Portal.
                    </p>
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-700">Username</label>
                            <Input
                                value={portalUsername}
                                onChange={(e) => setPortalUsername(e.target.value)}
                                placeholder="e.g. retailer_name"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-700">Password</label>
                            <Input
                                type="password"
                                value={portalPassword}
                                onChange={(e) => setPortalPassword(e.target.value)}
                                placeholder="Min 8 chars, 1 uppercase, 1 number, 1 special"
                            />
                        </div>
                        <Button
                            className="w-full"
                            disabled={!portalUsername || !portalPassword || portalMutation.isPending}
                            onClick={() => portalMutation.mutate({
                                customerId: portalDialogCustomer?.id,
                                username: portalUsername,
                                password: portalPassword,
                            })}
                        >
                            {portalMutation.isPending ? 'Creating...' : 'Create Portal Access'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Customer</AlertDialogTitle>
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
