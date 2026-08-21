import { useState, useEffect } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import Customers from '../features/customers/Customers';
import Suppliers from '../features/suppliers/Suppliers';
import CustomerDialog from '../features/customers/components/CustomerDialog';
import SupplierDialog from '../features/suppliers/components/SupplierDialog';

export default function Parties({ canViewCustomers = true, canViewSuppliers = true }) {
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const tabParam = searchParams.get('tab');
    const initialTab = tabParam === 'suppliers' && canViewSuppliers
        ? 'suppliers'
        : tabParam === 'retailer' && canViewCustomers
            ? 'retailer'
            : 'walk_in';

    // The FAB's "Add Walk-in/Retailer/Supplier" actions need a dialog that's
    // reachable no matter which sub-tab is currently visible — Radix unmounts
    // inactive TabsContent, so listening inside Customers/Suppliers wouldn't
    // hear the event unless that tab happens to already be active.
    const [fabCustomerDialog, setFabCustomerDialog] = useState({ open: false, type: 'walk_in' });
    const [fabSupplierDialogOpen, setFabSupplierDialogOpen] = useState(false);

    useEffect(() => {
        const onAddCustomer = (e) => setFabCustomerDialog({ open: true, type: e.detail?.type || 'walk_in' });
        const onAddSupplier = () => setFabSupplierDialogOpen(true);
        window.addEventListener('repairstock:add-customer', onAddCustomer);
        window.addEventListener('repairstock:add-supplier', onAddSupplier);
        return () => {
            window.removeEventListener('repairstock:add-customer', onAddCustomer);
            window.removeEventListener('repairstock:add-supplier', onAddSupplier);
        };
    }, []);

    // Lets Dashboard's Quick Actions jump straight into the Add Customer dialog
    useEffect(() => {
        if (location.state?.autoOpen) {
            setFabCustomerDialog({ open: true, type: 'walk_in' });
            navigate(location.pathname + location.search, { replace: true, state: {} });
        }
    }, [location.state]);

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Customers &amp; Suppliers</h1>
                <p className="text-muted-foreground">Manage your client base and supply chain</p>
            </div>

            <Tabs defaultValue={initialTab} className="space-y-6">
                <TabsList className="w-full bg-card border border-border shadow-premium p-1 rounded-xl">
                    {canViewCustomers && <TabsTrigger value="walk_in" className="rounded-lg font-semibold">Walk-in</TabsTrigger>}
                    {canViewCustomers && <TabsTrigger value="retailer" className="rounded-lg font-semibold">Retailers</TabsTrigger>}
                    {canViewSuppliers && <TabsTrigger value="suppliers" className="rounded-lg font-semibold">Suppliers</TabsTrigger>}
                </TabsList>
                {canViewCustomers && (
                    <TabsContent value="walk_in">
                        <Customers typeFilter="walk_in" />
                    </TabsContent>
                )}
                {canViewCustomers && (
                    <TabsContent value="retailer">
                        <Customers typeFilter="retailer" />
                    </TabsContent>
                )}
                {canViewSuppliers && (
                    <TabsContent value="suppliers">
                        <Suppliers />
                    </TabsContent>
                )}
            </Tabs>

            {canViewCustomers && (
                <CustomerDialog
                    open={fabCustomerDialog.open}
                    onOpenChange={(open) => setFabCustomerDialog((s) => ({ ...s, open }))}
                    customer={null}
                    defaultType={fabCustomerDialog.type}
                />
            )}
            {canViewSuppliers && (
                <SupplierDialog
                    open={fabSupplierDialogOpen}
                    onOpenChange={setFabSupplierDialogOpen}
                    supplier={null}
                />
            )}
        </div>
    );
}
