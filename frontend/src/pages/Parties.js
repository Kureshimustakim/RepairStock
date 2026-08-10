import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import Customers from '../features/customers/Customers';
import Suppliers from '../features/suppliers/Suppliers';

export default function Parties({ canViewCustomers = true, canViewSuppliers = true }) {
    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('tab') === 'suppliers' && canViewSuppliers ? 'suppliers' : 'customers';

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-gray-900">Customers &amp; Suppliers</h1>
                <p className="text-muted-foreground">Manage your client base and supply chain</p>
            </div>

            <Tabs defaultValue={initialTab} className="space-y-6">
                <TabsList>
                    {canViewCustomers && <TabsTrigger value="customers">Customers</TabsTrigger>}
                    {canViewSuppliers && <TabsTrigger value="suppliers">Suppliers</TabsTrigger>}
                </TabsList>
                {canViewCustomers && (
                    <TabsContent value="customers">
                        <Customers />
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
