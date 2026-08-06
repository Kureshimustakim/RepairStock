import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { axiosInstance } from '../../App';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import {
    Plus,
    Search,
    Truck,
    Phone,
    Mail,
    MapPin,
    Edit,
    Trash,
    MessageCircle,
    TrendingUp,
    IndianRupee
} from 'lucide-react';
import SupplierDialog from './components/SupplierDialog';
import { toast } from 'sonner';

export default function Suppliers() {
    const [searchQuery, setSearchQuery] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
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

    const handleDelete = (id) => {
        if (window.confirm('Are you sure? This cannot be undone.')) {
            deleteMutation.mutate(id);
        }
    };

    const handleEdit = (supplier) => {
        setEditingSupplier(supplier);
        setDialogOpen(true);
    };

    const handleAdd = () => {
        setEditingSupplier(null);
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

    if (isLoading) return <div className="p-8 text-center text-muted-foreground">Loading suppliers...</div>;

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Suppliers</h1>
                    <p className="text-muted-foreground">Manage your supply chain</p>
                </div>
                <Button onClick={handleAdd} className="gap-2">
                    <Plus className="w-4 h-4" /> Add Supplier
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Suppliers</p>
                            <h3 className="text-2xl font-bold">{stats.total}</h3>
                        </div>
                        <div className="p-3 bg-amber-100 rounded-full text-amber-600">
                            <Truck className="w-6 h-6" />
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="p-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground">Total Supplied</p>
                            <h3 className="text-2xl font-bold text-green-600">
                                ₹{stats.supplied.toLocaleString('en-IN')}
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
                {filteredSuppliers.map((supplier) => (
                    <Card key={supplier.id} className="group hover:shadow-lg transition-all border-amber-500/10 hover:border-amber-500/30">
                        <CardContent className="p-6 space-y-4">
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-lg">
                                        {supplier.name.charAt(0)}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg leading-tight">{supplier.name}</h3>
                                        <div className="flex items-center text-sm text-muted-foreground gap-1">
                                            <Phone className="w-3 h-3" /> {supplier.phone}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-2 text-sm">
                                {supplier.email && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Mail className="w-4 h-4" /> {supplier.email}
                                    </div>
                                )}
                                {supplier.address && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <MapPin className="w-4 h-4" /> {supplier.address}
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t flex items-center justify-between text-sm">
                                <div>
                                    <span className="text-muted-foreground">Due: </span>
                                    <span className={supplier.outstanding_balance > 0 ? "font-bold text-red-600" : "font-bold text-green-600"}>
                                        ₹{(supplier.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <Button size="sm" variant="outline" className="flex-1" onClick={() => handleEdit(supplier)}>
                                    <Edit className="w-4 h-4 mr-2" /> Edit
                                </Button>
                                <Button size="sm" variant="outline" className="flex-1 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => openWhatsApp(supplier.phone, supplier.name)}>
                                    <MessageCircle className="w-4 h-4 mr-2" /> Chat
                                </Button>
                                <Button size="icon" variant="destructive" className="h-9 w-9" onClick={() => handleDelete(supplier.id)}>
                                    <Trash className="w-4 h-4" />
                                </Button>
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
        </div>
    );
}
