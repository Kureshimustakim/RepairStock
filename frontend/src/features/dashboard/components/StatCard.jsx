import { Card } from '../../../components/ui/card';
import { Skeleton } from '../../../components/ui/skeleton';

const GRADIENTS = {
    green: { bg: 'gradient-success', text: 'text-green-600' },
    blue: { bg: 'gradient-secondary', text: 'text-blue-600' },
    purple: { bg: 'gradient-primary', text: 'text-indigo-600' },
    amber: { bg: 'gradient-warning', text: 'text-amber-600' },
    cyan: { bg: 'gradient-cool', text: 'text-cyan-600' },
};

export default function StatCard({ title, value, change, icon: Icon, type, color = 'blue', loading }) {
    const formatValue = (val) => {
        if (type === 'currency') {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: 'INR',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
            }).format(val);
        }
        return new Intl.NumberFormat('en-IN').format(val);
    };

    const gradient = GRADIENTS[color] || GRADIENTS.blue;

    if (loading) {
        return (
            <Card className="card-premium p-6 premium-surface">
                <div className="flex items-center justify-between">
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-[100px]" />
                        <Skeleton className="h-8 w-[80px]" />
                    </div>
                    <Skeleton className="h-14 w-14 rounded-2xl" />
                </div>
            </Card>
        );
    }

    return (
        <Card className="card-premium p-6 premium-surface hover-lift">
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">{title}</p>
                    <p className={`text-3xl font-bold truncate ${gradient.text}`}>{formatValue(value)}</p>
                    {change !== undefined && change !== 0 && (
                        <p className="text-xs text-gray-400 mt-1">
                            <span className={change > 0 ? 'text-green-500' : 'text-red-500'}>
                                {change > 0 ? '+' : ''}{change}%
                            </span>
                            {' '}from last month
                        </p>
                    )}
                </div>
                <div className={`w-14 h-14 rounded-2xl ${gradient.bg} shadow-glow flex items-center justify-center shrink-0`}>
                    <Icon className="w-7 h-7 text-white" />
                </div>
            </div>
        </Card>
    );
}
