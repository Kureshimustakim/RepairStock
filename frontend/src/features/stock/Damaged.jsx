import { useState } from 'react';
import { PackageX } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, Chip, ChipRow, Empty, ListBody, ListLoading } from '@/shared/components';
import { rupee, shortDate } from '@/shared/lib/format';
import { useDamaged, useDamagedActions } from '@/features/stock/api';
import { askConfirm } from '@/shared/lib/confirm';

const STATE = { loss: 'Loss', waiting: 'Waiting for replacement', replaced: 'Replaced' };
const NONE = { loss: 'No damaged part was counted as a loss.', waiting: 'No part is waiting for a replacement.', replaced: 'No part was replaced yet.' };

export default function Damaged() {
    const [state, setState] = useState('waiting');
    const query = useDamaged(state);
    const data = query.data || [];
    const { replaced, loss } = useDamagedActions();

    return (
        <div className="space-y-3">
            <p className="text-sm text-muted-foreground">To record a damaged part, open it in Stock and tap Damaged.</p>
            <ChipRow at={state} label="Damaged parts" className="max-lg:-mx-4 max-lg:px-4">
                {Object.entries(STATE).map(([k, label]) => <Chip key={k} active={state === k} onClick={() => setState(k)}>{label}</Chip>)}
            </ChipRow>
            <ListBody query={query} id={state} count={data.length} loading={<ListLoading rows={5} rowClass={state === 'waiting' && 'h-28 lg:h-28 items-start pt-6'} />} empty={<Empty icon={PackageX} text={NONE[state]} />}>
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
                                <div className="grid grid-cols-2 lg:flex lg:justify-end gap-2 mt-2.5 lg:mt-1">
                                    <Button variant="outline" className="px-1.5 lg:px-4 max-sm:text-[13px]" onClick={async () => (await askConfirm({ title: 'Make it a loss?', message: 'The supplier will not replace this part. Its cost is counted as a loss.', confirmText: 'Make it a loss' })) && loss.mutate(d.id)}>Make it a loss</Button>
                                    <Button variant="outline" className="px-1.5 lg:px-4 max-sm:text-[13px]" loading={replaced.isPending && replaced.variables === d.id} onClick={() => replaced.mutate(d.id)}>Replacement received</Button>
                                </div>
                            )}
                        </div>
                    ))}
                </Card>
            </ListBody>
        </div>
    );
}
