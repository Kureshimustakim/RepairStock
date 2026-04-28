import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../../../components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ShoppingBag, Eye, Truck } from 'lucide-react';

export default function PurchaseList({ purchases, loading, onViewPurchase }) {
    if (loading) {
        return <div className="text-center py-10">Loading purchase history...</div>;
    }

    if (!purchases?.length) {
        return (
            <Card className="min-h-[400px] flex flex-col items-center justify-center text-center p-6">
                <div className="rounded-full bg-muted p-6 mb-4">
                    <ShoppingBag className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg">No purchases recorded</h3>
                <p className="text-muted-foreground">Start by recording a new purchase order.</p>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Purchase History</CardTitle>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Supplier</TableHead>
                            <TableHead>Items</TableHead>
                            <TableHead>Total</TableHead>
                            <TableHead>Paid</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {purchases.map((purchase) => (
                            <TableRow key={purchase.id}>
                                <TableCell>{new Date(purchase.created_at).toLocaleDateString()}</TableCell>
                                <TableCell className="font-medium flex items-center gap-2">
                                    <Truck className="w-4 h-4 text-muted-foreground" />
                                    {purchase.supplier_name}
                                </TableCell>
                                <TableCell>{purchase.items?.length || 0} items</TableCell>
                                <TableCell className="font-bold">
                                    {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(purchase.total)}
                                </TableCell>
                                <TableCell>
                                    {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(purchase.paid_amount)}
                                </TableCell>
                                <TableCell>
                                    <Badge variant={purchase.due_amount > 0 ? "destructive" : "success"} className={purchase.due_amount > 0 ? "bg-red-500" : "bg-green-500"}>
                                        {purchase.due_amount > 0 ? `Due: ${purchase.due_amount}` : 'Paid'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button variant="ghost" size="sm" onClick={() => onViewPurchase(purchase)}>
                                        <Eye className="w-4 h-4 mr-2" /> View
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
