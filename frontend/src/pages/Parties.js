import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import Customers from '../features/customers/Customers';
import Suppliers from '../features/suppliers/Suppliers';

export default function Parties({ canViewCustomers = true, canViewSuppliers = true }) {
    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('tab') === 'suppliers' && canViewSuppliers ? 'suppliers' : 'customers';

    return (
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
    );
}
