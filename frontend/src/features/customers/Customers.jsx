import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    IndianRupee
} from 'lucide-react';
import CustomerDialog from './components/CustomerDialog';
import { toast } from 'sonner';

export default function Customers() {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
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

    const handleDelete = (id) => {
        if (window.confirm('Are you sure? This cannot be undone.')) {
            deleteMutation.mutate(id);
        }
    };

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

    const filteredCustomers = customers.filter(c =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery)
    );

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
                                        <h3 className="font-bold text-lg leading-tight">{customer.name}</h3>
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
                                        ₹{customer.outstanding_balance || 0}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <Button size="sm" variant="outline" className="flex-1" onClick={() => handleEdit(customer)}>
                                    <Edit className="w-4 h-4 mr-2" /> Edit
                                </Button>
                                <Button size="sm" variant="outline" className="flex-1 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => openWhatsApp(customer.phone, customer.name)}>
                                    <MessageCircle className="w-4 h-4 mr-2" /> Chat
                                </Button>
                                <Button size="icon" variant="destructive" className="h-9 w-9" onClick={() => handleDelete(customer.id)}>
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
        </div>
    );
}
