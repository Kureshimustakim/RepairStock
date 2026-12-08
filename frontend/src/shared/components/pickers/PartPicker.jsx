import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Chip, Empty, Loading, SearchBox, useDebounced } from '@/shared/components';
import { get } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { useMeta } from '@/shared/api/queries';
import { NewPartForm } from '@/shared/components/pickers/NewPartForm';

/**
 * Easy part picking: search, filter by category, then tap the row.
 * inStockOnly hides empty rows (sales, repairs, damaged).
 * customerType shows the price for retailer or direct.
 */
export function PartPicker({ open, onOpenChange, onPick, inStockOnly = false, allowNew = false, title = 'Choose part', priceFor = '' }) {
    const { data: meta } = useMeta();
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const { data = [], isLoading } = useQuery({
        queryKey: ['/catalog/stock', 'picker', dq, partType, inStockOnly, priceFor],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, in_stock: inStockOnly, limit: 200, ...(priceFor ? { price_for: priceFor } : {}) }),
        enabled: open,
    });

    return (
        <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setAdding(false); }}>
            <DialogContent className="max-w-lg max-h-[90dvh] flex flex-col">
                <DialogHeader><DialogTitle>{adding ? 'New part' : title}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="overflow-y-auto"><NewPartForm initialModel={q} onCancel={() => setAdding(false)} onSaved={(row) => { setAdding(false); onPick(row); onOpenChange(false); }} /></div>
                ) : (
                    <>
                        <SearchBox value={q} onChange={setQ} placeholder="Model, mark or quality (e.g. y200 oled)" autoFocus />
                        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                            <Chip active={!partType} onClick={() => setPartType('')}>All</Chip>
                            {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                        </div>
                        <div className="overflow-y-auto flex-1 min-h-[160px] -mx-1 px-1">
                            {isLoading ? <Loading /> : data.length === 0 ? (
                                <Empty text={inStockOnly ? 'No matching part in stock' : 'No matching part'} />
                            ) : data.map((row) => (
                                <button key={row.id} onClick={() => { onPick(row); onOpenChange(false); }}
                                    className="w-full flex items-center justify-between py-3 px-2 rounded-lg hover:bg-muted text-left border-b border-border last:border-0">
                                    <span className="min-w-0">
                                        <span className="block font-semibold truncate">{row.label}</span>
                                        {priceFor ? (
                                            <span className={`text-xs ${row.price ? 'text-muted-foreground' : 'text-amber-700'}`}>
                                                {row.price ? `Price ${rupee(row.price)}` : 'No price set (add in Prices)'}
                                            </span>
                                        ) : <span className="text-xs text-muted-foreground">Avg cost {rupee(row.avg_cost)}</span>}
                                    </span>
                                    <span className={`text-sm font-bold tabular-nums ${row.count === 0 ? 'text-red-700' : ''}`}>{row.count} pcs</span>
                                </button>
                            ))}
                        </div>
                        {allowNew && <Button variant="outline" onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> New part</Button>}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
