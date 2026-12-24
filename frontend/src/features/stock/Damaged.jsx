import { useState } from 'react';
import { PackageX } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, Chip, Empty, Loading, LoadError } from '@/shared/components';
import { rupee, shortDate } from '@/shared/lib/format';
import { useDamaged, useDamagedActions } from '@/features/stock/api';
import { askConfirm } from '@/shared/lib/confirm';

const STATE = { loss: 'Loss', waiting: 'Waiting for replacement', replaced: 'Replaced' };

export default function Damaged() {
    const [state, setState] = useState('waiting');
    const { data = [], isLoading, isError, refetch } = useDamaged(state);
    const { replaced, loss } = useDamagedActions();

    return (
        <div className="space-y-3">
            <p className="text-sm text-muted-foreground">To record a damaged part, open it in Stock and tap Damaged.</p>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {Object.entries(STATE).map(([k, label]) => <Chip key={k} active={state === k} onClick={() => setState(k)}>{label}</Chip>)}
            </div>
            {isError && !data.length ? <LoadError onRetry={refetch} /> : isLoading ? <Loading /> : data.length === 0 ? <Empty icon={PackageX} text="Nothing here." /> : (
                <Card className="divide-y divide-border py-1">
                    {data.map((d) => (
                        <div key={d.id} className="py-3">
                            <div className="flex justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-[15px] font-semibold truncate"><span className="tabular-nums">{d.qty} ×</span> {d.label}</p>
                                    <p className="text-[13px] text-muted-foreground">{shortDate(d.date)}{d.reason ? ` · ${d.reason}` : ''}{d.supplier_name ? ` · ${d.supplier_name}` : ''}</p>
                                </div>
                                <span className="font-semibold tabular-nums flex-shrink-0">{rupee(d.cost)}</span>
                            </div>
                            {d.state === 'waiting' && (
                                <div className="grid grid-cols-2 gap-2 mt-2.5">
                                    <Button variant="outline" onClick={async () => (await askConfirm({ title: 'Make it a loss?', message: 'The supplier will not replace this part. Its cost is counted as a loss.', confirmText: 'Make it a loss' })) && loss.mutate(d.id)}>Make it a loss</Button>
                                    <Button onClick={() => replaced.mutate(d.id)}>Replacement received</Button>
                                </div>
                            )}
                        </div>
                    ))}
                </Card>
            )}
        </div>
    );
}
