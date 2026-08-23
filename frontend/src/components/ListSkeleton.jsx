import { Card, CardContent } from './ui/card';
import { Skeleton } from './ui/skeleton';

// Shared loading placeholder for list pages (Sales/Purchases/Repairs/Payments/
// Customers/Suppliers), replacing plain "Loading..." text with something that
// hints at the row shape about to appear.
export default function ListSkeleton({ rows = 4 }) {
    return (
        <div className="space-y-3">
            {Array.from({ length: rows }).map((_, i) => (
                <Card key={i}>
                    <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-2 flex-1">
                                <Skeleton className="h-4 w-1/3" />
                                <Skeleton className="h-3 w-2/3" />
                            </div>
                            <div className="text-right shrink-0 space-y-2">
                                <Skeleton className="h-4 w-16" />
                                <Skeleton className="h-4 w-12" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
