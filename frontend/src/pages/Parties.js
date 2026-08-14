import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import Customers from '../features/customers/Customers';
import Suppliers from '../features/suppliers/Suppliers';

export default function Parties({ canViewCustomers = true, canViewSuppliers = true }) {
    const [searchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const initialTab = tabParam === 'suppliers' && canViewSuppliers
        ? 'suppliers'
        : tabParam === 'retailer' && canViewCustomers
            ? 'retailer'
            : 'walk_in';

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Customers &amp; Suppliers</h1>
                <p className="text-muted-foreground">Manage your client base and supply chain</p>
            </div>

            <Tabs defaultValue={initialTab} className="space-y-6">
                <TabsList className="bg-white border border-gray-200 shadow-premium p-1 rounded-xl">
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
        </div>
    );
}
