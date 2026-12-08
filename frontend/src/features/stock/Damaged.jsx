import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/shared/ui/button';
import { Card, Chip, Empty, Loading } from '@/shared/components';
import { get, post } from '@/shared/api/client';
import { rupee, shortDate } from '@/shared/lib/format';
import { useSave } from '@/shared/api/queries';
import { askConfirm } from '@/shared/lib/confirm';

const STATE = { loss: 'Loss', waiting: 'Waiting for replacement', replaced: 'Replaced' };

export default function Damaged() {
    const [state, setState] = useState('waiting');
    const { data = [], isLoading } = useQuery({ queryKey: ['/damaged', state], queryFn: () => get('/damaged', { state }) });
    const replaced = useSave((id) => post(`/damaged/${id}/replaced`), { success: 'Back in stock' });
    const loss = useSave((id) => post(`/damaged/${id}/loss`), { success: 'Marked as loss' });

    return (
        <div className="space-y-3">
            <p className="text-sm text-muted-foreground">To record a damaged part, open it in Stock and tap Damaged.</p>
            <div className="flex gap-1.5 overflow-x-auto">
                {Object.entries(STATE).map(([k, label]) => <Chip key={k} active={state === k} onClick={() => setState(k)}>{label}</Chip>)}
            </div>
            {isLoading ? <Loading /> : data.length === 0 ? <Empty text="Nothing here." /> : (
                <Card className="divide-y divide-border py-1">
                    {data.map((d) => (
                        <div key={d.id} className="py-3">
                            <div className="flex justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-semibold truncate">{d.qty} × {d.label}</p>
                                    <p className="text-xs text-muted-foreground">{shortDate(d.date)}{d.reason ? ` · ${d.reason}` : ''}{d.supplier_name ? ` · ${d.supplier_name}` : ''}</p>
                                </div>
                                <span className="font-semibold tabular-nums">{rupee(d.cost)}</span>
                            </div>
                            {d.state === 'waiting' && (
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    <Button size="sm" onClick={() => replaced.mutate(d.id)}>Replacement received</Button>
                                    <Button size="sm" variant="outline" onClick={async () => (await askConfirm({ title: 'Make it a loss?', message: 'The supplier will not replace this part. Its cost is counted as a loss.', confirmText: 'Make it a loss' })) && loss.mutate(d.id)}>Make it a loss</Button>
                                </div>
                            )}
                        </div>
                    ))}
                </Card>
            )}
        </div>
    );
}
