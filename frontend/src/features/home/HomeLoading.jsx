import { Card, Line, LineBoxes, LineRows, Loading } from '@/shared/components';

/* Home while its numbers are on the way: the same cards in the same places. */

export function PhoneHomeLoading() {
    return (
        <Loading>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Card hero className="h-[235px] pb-1.5 md:col-span-2 flex flex-col">
                    <Line className="w-44 mt-0.5" />
                    <Line className="h-7 w-40 mt-4" />
                    <div className="mt-auto -mx-4 border-t border-border divide-y divide-border"><LineRows rows={3} className="px-4 h-11" /></div>
                </Card>
                <Card className="h-[185px]">
                    <Line className="w-32 mt-1" />
                    <Line className="h-5 w-36 mt-4" />
                    <LineRows rows={1} className="h-10 mt-1.5" />
                    <Line className="h-9 w-full mt-2.5 rounded-xl" />
                </Card>
                <Card><Line className="w-28 mt-1 mb-4" /><LineRows rows={3} className="h-10" /></Card>
                <Card><Line className="w-24 mt-1 mb-4" /><LineBoxes boxes={3} className="h-[66px]" /></Card>
                <Card><Line className="w-32 mt-1 mb-4" /><LineBoxes boxes={2} className="h-16" /></Card>
            </div>
        </Loading>
    );
}

export function ComputerHomeLoading() {
    return (
        <Loading>
            <div className="space-y-5">
                <Card hero className="lg:p-6 grid grid-cols-[minmax(180px,260px)_minmax(0,1fr)] items-center h-[136px]">
                    <div className="pr-6"><Line className="w-28" /><Line className="h-7 w-36 mt-3" /><Line className="w-24 mt-3" /></div>
                    <div className="pl-7 border-l border-border"><Line className="w-24" /><Line className="h-8 w-44 mt-2.5" /><Line className="h-2 w-full mt-4" /></div>
                </Card>
                <div className="grid grid-cols-7 gap-3">
                    {Array.from({ length: 7 }, (_, i) => (
                        <Card key={i} className="lg:p-3 h-[134px] flex flex-col items-center gap-2">
                            <Line className="h-3 w-8" /><span className="skeleton block w-11 h-11 rounded-full" /><Line className="h-3 w-12 mt-0.5" /><Line className="h-2.5 w-16" />
                        </Card>
                    ))}
                </div>
                <div className="grid grid-cols-3 gap-5">
                    <div className="space-y-5">
                        <Card className="h-[214px]"><Line className="w-28 mt-1 mb-5" /><LineRows rows={3} className="h-11" /></Card>
                        <Card className="h-[222px]"><Line className="w-28 mt-1 mb-5" /><Line className="h-6 w-32" /></Card>
                    </div>
                    <Card className="h-[456px]"><Line className="w-24 mt-1 mb-5" /><Line className="h-6 w-32 mb-3" /><LineRows rows={5} className="h-[43px]" /></Card>
                    <div className="space-y-5">
                        <Card className="h-[186px]"><Line className="w-28 mt-1 mb-5" /><Line className="h-6 w-32 mb-4" /><LineBoxes boxes={2} className="h-16" /></Card>
                        <Card className="h-[250px]"><Line className="w-28 mt-1 mb-4" /><LineRows rows={5} className="h-[34px]" /></Card>
                    </div>
                </div>
            </div>
        </Loading>
    );
}
