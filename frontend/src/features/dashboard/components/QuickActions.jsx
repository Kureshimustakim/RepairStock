import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Link } from 'react-router-dom';
import { ShoppingCart, Truck, Package, Users } from 'lucide-react';
import { cn } from '../../../lib/utils';

const actions = [
    {
        label: 'New Sale',
        href: '/sales',
        icon: ShoppingCart,
        color: 'text-green-500',
        bg: 'bg-green-500/10 hover:bg-green-500/20',
        border: 'border-green-500/20'
    },
    {
        label: 'New Purchase',
        href: '/purchases',
        icon: Truck,
        color: 'text-blue-500',
        bg: 'bg-blue-500/10 hover:bg-blue-500/20',
        border: 'border-blue-500/20'
    },
    {
        label: 'Add Product',
        href: '/products',
        icon: Package,
        color: 'text-purple-500',
        bg: 'bg-purple-500/10 hover:bg-purple-500/20',
        border: 'border-purple-500/20'
    },
    {
        label: 'Add Customer',
        href: '/customers',
        icon: Users,
        color: 'text-orange-500',
        bg: 'bg-orange-500/10 hover:bg-orange-500/20',
        border: 'border-orange-500/20'
    },
];

export default function QuickActions() {
    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {actions.map((action) => (
                <Link key={action.label} to={action.href}>
                    <Card className={cn("transition-all duration-200 hover:shadow-md cursor-pointer h-full", action.bg, action.border)}>
                        <CardContent className="flex flex-col items-center justify-center p-6 space-y-2">
                            <div className={cn("p-3 rounded-full bg-background/80 backdrop-blur-sm shadow-sm", action.color)}>
                                <action.icon className="w-6 h-6" />
                            </div>
                            <span className="font-medium">{action.label}</span>
                        </CardContent>
                    </Card>
                </Link>
            ))}
        </div>
    );
}
