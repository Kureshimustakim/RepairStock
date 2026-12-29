import { Card, Loading } from '@/shared/components';
import { cn } from '@/shared/lib/utils';

/* Home while its numbers are on the way: the same cards in the same places, with
 * grey lines in them, so nothing moves when the numbers come. */

const Line = ({ className }) => <span className={cn('skeleton block h-3.5', className)} />;

/** Rows with a name on the left and an amount on the right. */
const Rows = ({ rows, className }) => Array.from({ length: rows }, (_, i) => (
    <div key={i} className={cn('flex items-center justify-between', className)}>
        <Line className={['w-1/2', 'w-2/5', 'w-3/5'][i % 3]} /><Line className="w-16" />
    </div>
));

const Tiles = ({ tiles, className }) => (
    <div className="grid grid-flow-col auto-cols-fr gap-2">
        {Array.from({ length: tiles }, (_, i) => <span key={i} className={cn('skeleton block rounded-xl', className)} />)}
    </div>
);

export function PhoneHomeLoading() {
    return (
        <Loading>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Card hero className="pb-1.5 md:col-span-2">
                    <Line className="w-44 mt-1.5" />
                    <Line className="h-7 w-40 mt-5" />
                    <div className="mt-4 -mx-4 border-t border-border divide-y divide-border"><Rows rows={3} className="px-4 h-11" /></div>
                </Card>
                <Card>
                    <Line className="w-32 mt-1" />
                    <Line className="h-5 w-36 mt-4" />
                    <Rows rows={1} className="h-10 mt-2" />
                    <Line className="h-9 w-full mt-3 rounded-xl" />
                </Card>
                <Card><Line className="w-28 mt-1 mb-4" /><Rows rows={3} className="h-10" /></Card>
                <Card><Line className="w-24 mt-1 mb-4" /><Tiles tiles={3} className="h-[66px]" /></Card>
                <Card><Line className="w-32 mt-1 mb-4" /><Tiles tiles={2} className="h-16" /></Card>
            </div>
        </Loading>
    );
}

export function ComputerHomeLoading() {
    return (
        <Loading>
            <div className="space-y-5">
                <Card hero className="lg:p-6 grid grid-cols-[minmax(180px,260px)_minmax(0,1fr)] items-center h-[146px]">
                    <div className="pr-6"><Line className="w-28" /><Line className="h-7 w-36 mt-3" /><Line className="w-24 mt-3" /></div>
                    <div className="pl-7 border-l border-border"><Line className="w-24" /><Line className="h-9 w-44 mt-3" /><Line className="h-2 w-full mt-5" /></div>
                </Card>
                <div className="grid grid-cols-7 gap-3">
                    {Array.from({ length: 7 }, (_, i) => (
                        <Card key={i} className="lg:p-3 h-[126px] flex flex-col items-center justify-between">
                            <Line className="h-3 w-8" /><span className="skeleton block w-11 h-11 rounded-full" /><Line className="h-3 w-12" />
                        </Card>
                    ))}
                </div>
                <div className="grid grid-cols-3 gap-5">
                    <Card className="h-[420px]"><Line className="w-28 mt-1 mb-6" /><Rows rows={3} className="h-11" /></Card>
                    <Card className="h-[420px]"><Line className="w-24 mt-1 mb-6" /><Line className="h-6 w-32 mb-4" /><Rows rows={5} className="h-11" /></Card>
                    <Card className="h-[420px]"><Line className="w-28 mt-1 mb-6" /><Line className="h-6 w-32 mb-4" /><Tiles tiles={2} className="h-16" /></Card>
                </div>
            </div>
        </Loading>
    );
}
