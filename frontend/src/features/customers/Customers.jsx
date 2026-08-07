import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../App';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import {
    Plus,
    Search,
    Users,
    Phone,
    Mail,
    MapPin,
    Edit,
    Trash,
    MessageCircle,
    TrendingUp,
    IndianRupee,
    BookOpen,
    Shield
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import CustomerDialog from './components/CustomerDialog';
import { toast } from 'sonner';

export default function Customers() {
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [portalDialogCustomer, setPortalDialogCustomer] = useState(null);
    const [portalUsername, setPortalUsername] = useState('');
    const [portalPassword, setPortalPassword] = useState('');
    const queryClient = useQueryClient();
    const navigate = useNavigate();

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

    const handleDelete = (id) => {
        if (window.confirm('Are you sure? This cannot be undone.')) {
            deleteMutation.mutate(id);
        }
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
        onError: (err) => toast.error(err.response?.data?.detail || 'Failed to create portal access'),
    });

    const handleEdit = (customer) => {
        setEditingCustomer(customer);
        setDialogOpen(true);
    };

    const handleAdd = () => {
        setEditingCustomer(null);
        setDialogOpen(true);
    };

    const openWhatsApp = (phone, name) => {
        const message = `Hello ${name}, thank you for being part of our network!`;
        const url = `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    };

    const filteredCustomers = customers
        .filter(c =>
            (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.phone || '').includes(searchQuery)
        )
        .filter(c => {
            if (typeFilter === 'all') return true;
            if (typeFilter === 'retailer') return c.customer_type === 'retailer';
            return c.customer_type !== 'retailer';
        });

    const stats = {
        total: customers.length,
        purchases: customers.reduce((acc, c) => acc + (c.total_purchases || 0), 0),
        outstanding: customers.reduce((acc, c) => acc + (c.outstanding_balance || 0), 0)
    };

    if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading customers...</div>;

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Customers</h1>
                    <p className="text-muted-foreground">Manage your client base</p>
                </div>
                <Button onClick={handleAdd} className="gap-2">
                    <Plus className="w-4 h-4" /> Add Customer
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Customers</p>
                            <h3 className="text-2xl font-bold">{stats.total}</h3>
                        </div>
                        <div className="p-3 bg-primary/10 rounded-full text-primary">
                            <Users className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Purchases</p>
                            <h3 className="text-2xl font-bold text-green-600">
                                ₹{stats.purchases.toLocaleString('en-IN')}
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
                            <p className="text-sm font-medium text-muted-foreground">Outstanding</p>
                            <h3 className="text-2xl font-bold text-red-600">
                                ₹{stats.outstanding.toLocaleString('en-IN')}
                            </h3>
                        </div>
                        <div className="p-3 bg-red-100 rounded-full text-red-600">
                            <IndianRupee className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="flex items-center bg-card p-4 rounded-lg border gap-4">
                <Search className="w-5 h-5 text-muted-foreground" />
                <Input
                    placeholder="Search by name or phone..."
                    className="border-0 focus-visible:ring-0 px-0 h-auto text-base"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {/* Type filter tabs */}
            <div className="flex gap-2">
                {[
                    { value: 'all', label: 'All' },
                    { value: 'walk_in', label: 'Walk-in' },
                    { value: 'retailer', label: 'Retailers' },
                ].map(tab => (
                    <button
                        key={tab.value}
                        onClick={() => setTypeFilter(tab.value)}
                        className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${typeFilter === tab.value
                            ? 'bg-gray-900 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCustomers.map((customer) => (
                    <Card key={customer.id} className="group hover:shadow-lg transition-all">
                        <CardContent className="p-6 space-y-4">
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                                        {customer.name.charAt(0)}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-lg leading-tight">{customer.name}</h3>
                                            {customer.customer_type === 'retailer' && (
                                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-100 text-blue-700 rounded-full">Retailer</span>
                                            )}
                                        </div>
                                        <div className="flex items-center text-sm text-muted-foreground gap-1">
                                            <Phone className="w-3 h-3" /> {customer.phone}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-2 text-sm">
                                {customer.email && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Mail className="w-4 h-4" /> {customer.email}
                                    </div>
                                )}
                                {customer.address && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <MapPin className="w-4 h-4" /> {customer.address}
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t flex items-center justify-between text-sm">
                                <div>
                                    <span className="text-muted-foreground">Balance: </span>
                                    <span className={customer.outstanding_balance > 0 ? "font-bold text-red-600" : "font-bold text-green-600"}>
                                        ₹{(customer.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2">
                                <Button size="sm" variant="outline" onClick={() => navigate(`/staff/reports?tab=ledger&party=customer&id=${customer.id}`)}>
                                    <BookOpen className="w-4 h-4 mr-1" /> Ledger
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => handleEdit(customer)}>
                                    <Edit className="w-4 h-4 mr-1" /> Edit
                                </Button>
                                <Button size="sm" variant="outline" className="text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => openWhatsApp(customer.phone, customer.name)}>
                                    <MessageCircle className="w-4 h-4 mr-1" /> Chat
                                </Button>
                                {customer.customer_type === 'retailer' && !customer.portal_user_id && (
                                    <Button size="sm" variant="outline" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={() => setPortalDialogCustomer(customer)}>
                                        <Shield className="w-4 h-4 mr-1" /> Give Access
                                    </Button>
                                )}
                                {customer.portal_user_id && (
                                    <span className="text-[10px] font-semibold text-green-600 bg-green-50 px-2 py-1 rounded-full">Portal Active ✓</span>
                                )}
                                <Button size="icon" variant="destructive" className="h-8 w-8 ml-auto" onClick={() => handleDelete(customer.id)}>
                                    <Trash className="w-4 h-4" />
                                </Button>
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

            {/* Portal Access Dialog */}
            <Dialog open={!!portalDialogCustomer} onOpenChange={(open) => { if (!open) setPortalDialogCustomer(null); }}>
                <DialogContent className="sm:max-w-[400px]">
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
        </div>
    );
}
