import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Card, Chip, Empty, Loading, PageHeader, SearchBox, useDebounced } from '../../components/common';
import { NewPartForm } from '../../components/Pickers';
import { get } from '../../lib/api';
import { rupee, rupeeShort } from '../../lib/format';
import { partTypeLabel, useMeta } from '../../lib/queries';
import StockItem from './StockItem';
import Damaged from './Damaged';

/** Stock tree: model > part type > (mark > quality) > count. */
export default function Stock() {
    const { data: meta } = useMeta();
    const [params, setParams] = useSearchParams();
    const tab = params.get('tab') || 'stock';
    const low = params.get('low') === '1';
    const [q, setQ] = useState('');
    const [partType, setPartType] = useState('');
    const [open, setOpen] = useState({});
    const [selected, setSelected] = useState(null);
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const { data = [], isLoading } = useQuery({
        queryKey: ['/catalog/stock', dq, partType, low],
        queryFn: () => get('/catalog/stock', { q: dq, part_type: partType, low, limit: 2000 }),
        enabled: tab === 'stock',
    });

    const models = useMemo(() => {
        const map = new Map();
        data.forEach((row) => {
            const m = map.get(row.model_name) || { name: row.model_name, count: 0, value: 0, parts: new Map() };
            m.count += row.count;
            m.value += row.total_cost;
            const p = m.parts.get(row.part_type) || { key: row.part_type, count: 0, rows: [] };
            p.count += row.count;
            p.rows.push(row);
            m.parts.set(row.part_type, p);
            map.set(row.model_name, m);
        });
        return [...map.values()];
    }, [data]);
    const totalValue = data.reduce((s, r) => s + r.total_cost, 0);
    const expandAll = !!dq || low || models.length <= 3;

    return (
        <div className="space-y-4">
            <PageHeader title="Stock" subtitle={tab === 'stock' ? `${data.reduce((s, r) => s + r.count, 0)} pieces · ${rupeeShort(totalValue)} at cost` : 'Damaged parts'}
                actions={tab === 'stock' && <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Part</Button>} />
            <div className="flex gap-1.5">
                <Chip active={tab === 'stock'} onClick={() => setParams({})}>Stock</Chip>
                <Chip active={tab === 'damaged'} onClick={() => setParams({ tab: 'damaged' })}>Damaged parts</Chip>
            </div>

            {tab === 'damaged' ? <Damaged /> : (
                <>
                    <SearchBox value={q} onChange={setQ} placeholder="Search model, mark or quality" />
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                        <Chip active={low} onClick={() => setParams(low ? {} : { low: '1' })}>Low stock</Chip>
                        <Chip active={!partType} onClick={() => setPartType('')}>All parts</Chip>
                        {meta?.part_types?.map((p) => <Chip key={p.key} active={partType === p.key} onClick={() => setPartType(p.key)}>{p.label}</Chip>)}
                    </div>
                    {isLoading ? <Loading /> : models.length === 0 ? (
                        <Empty text={low ? 'No part is below its low-stock limit.' : 'No stock yet. Add parts here, or import a CSV file in Settings.'} />
                    ) : (
                        <div className="space-y-2">
                            {models.map((m) => {
                                const isOpen = expandAll || open[m.name];
                                return (
                                    <Card key={m.name} className="p-0 overflow-hidden">
                                        <button className="w-full flex items-center justify-between p-4 text-left" onClick={() => setOpen({ ...open, [m.name]: !open[m.name] })}>
                                            <span className="flex items-center gap-2 font-bold">{isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />} {m.name}</span>
                                            <span className="text-sm text-muted-foreground tabular-nums">{m.count} pcs · {rupee(m.value)}</span>
                                        </button>
                                        {isOpen && (
                                            <div className="px-4 pb-3 space-y-3">
                                                {[...m.parts.values()].map((p) => (
                                                    <div key={p.key}>
                                                        <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                                                            <span>{partTypeLabel(meta, p.key)}</span><span>{p.count}</span>
                                                        </div>
                                                        <div className="rounded-xl border border-border divide-y divide-border">
                                                            {p.rows.map((row) => {
                                                                const isLow = row.low_limit > 0 && row.count <= row.low_limit;
                                                                return (
                                                                    <button key={row.id} onClick={() => setSelected(row)} className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-muted/50">
                                                                        <span className="text-sm">{[row.mark, row.quality].filter(Boolean).join(' · ') || partTypeLabel(meta, row.part_type)}</span>
                                                                        <span className={`text-sm font-bold tabular-nums ${row.count === 0 ? 'text-red-500' : isLow ? 'text-amber-600' : ''}`}>{row.count}</span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            <StockItem row={selected} onClose={() => setSelected(null)} />
            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Add part</DialogTitle></DialogHeader>
                    <NewPartForm withCount onSaved={() => setAdding(false)} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
