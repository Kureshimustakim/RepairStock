import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../App';
import Customers from '../features/customers/Customers';
import Suppliers from '../features/suppliers/Suppliers';

export default function Parties({ canViewCustomers = true, canViewSuppliers = true }) {
    const [searchParams] = useSearchParams();
    const initialFilter = searchParams.get('tab') === 'suppliers' && canViewSuppliers ? 'supplier' : 'customer';
    const [activeFilter, setActiveFilter] = useState(initialFilter);

    // Same queryKeys Customers.jsx / Suppliers.jsx use — React Query dedupes
    // this against their own fetch, so it's not an extra network request.
    const { data: customers = [] } = useQuery({
        queryKey: ['customers'],
        queryFn: async () => (await axiosInstance.get('/customers')).data,
        enabled: canViewCustomers,
    });
    const { data: suppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: async () => (await axiosInstance.get('/suppliers')).data,
        enabled: canViewSuppliers,
    });

    const walkInCount = customers.filter((c) => c.customer_type !== 'retailer').length;
    const retailerCount = customers.filter((c) => c.customer_type === 'retailer').length;

    const filters = [
        { value: 'customer', label: 'Customer', count: walkInCount, visible: canViewCustomers },
        { value: 'retailer', label: 'Retailer', count: retailerCount, visible: canViewCustomers },
        { value: 'supplier', label: 'Supplier', count: suppliers.length, visible: canViewSuppliers },
    ].filter((f) => f.visible);

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Customers &amp; Suppliers</h1>
                <p className="text-muted-foreground">Manage your client base and supply chain</p>
            </div>

            <div className="flex gap-2">
                {filters.map((f) => (
                    <button
                        key={f.value}
                        onClick={() => setActiveFilter(f.value)}
                        className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${activeFilter === f.value
                            ? 'bg-foreground text-background'
                            : 'bg-muted text-muted-foreground hover:bg-border'
                            }`}
                    >
                        {f.label}
                        <span className={`text-xs font-semibold px-1.5 rounded-full ${activeFilter === f.value ? 'bg-background/20' : 'bg-border'
                            }`}>
                            {f.count}
                        </span>
                    </button>
                ))}
            </div>

            {canViewCustomers && (activeFilter === 'customer' || activeFilter === 'retailer') && (
                <Customers typeFilter={activeFilter === 'retailer' ? 'retailer' : 'walk_in'} />
            )}
            {canViewSuppliers && activeFilter === 'supplier' && <Suppliers />}
        </div>
    );
}
