import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Empty, Field, Loading, SearchBox } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get, post } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { useSave } from '@/shared/api/queries';

/** Pick a retailer or supplier, or add a new one on the spot. */
export function PartyPicker({ open, onOpenChange, type = 'retailer', onPick }) {
    const [q, setQ] = useState('');
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState({ name: '', owner_name: '', mobile: '' });
    const dq = useDebounced(q);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const { data = [], isLoading } = useQuery({ queryKey: [path, dq], queryFn: () => get(path, { q: dq }), enabled: open });
    const save = useSave(() => post(path, form), {
        onDone: (party) => { setAdding(false); setForm({ name: '', owner_name: '', mobile: '' }); onPick(party); onOpenChange(false); },
    });
    const isRetailer = type === 'retailer';
    const label = isRetailer ? 'retailer' : 'supplier';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md flex flex-col">
                <DialogHeader><DialogTitle>Choose {label}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="space-y-3">
                        <div className={isRetailer ? 'grid grid-cols-2 gap-2.5' : undefined}>
                            <Field label={isRetailer ? 'Shop name' : 'Name'}>
                                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
                            </Field>
                            {isRetailer && (
                                <Field label="Owner (optional)">
                                    <Input value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} />
                                </Field>
                            )}
                        </div>
                        <Field label="Mobile">
                            <Input value={form.mobile} inputMode="tel" onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                        </Field>
                        <div className="flex gap-2">
                            <Button variant="outline" className="flex-1" onClick={() => setAdding(false)}>Back</Button>
                            <Button loading={save.isPending} className="flex-1" disabled={!form.name.trim() || save.isPending} onClick={() => save.mutate()}>Save {label}</Button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Search and + New on one row */}
                        <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder={isRetailer ? 'Shop, owner or mobile' : `Search ${label}s`} autoFocus /></div>
                            <Button variant="outline" className="h-10 rounded-full px-3.5 flex-shrink-0" onClick={() => { setAdding(true); setForm({ name: q, owner_name: '', mobile: '' }); }}>
                                <Plus className="w-4 h-4" /> New
                            </Button>
                        </div>
                        <div className="overflow-y-auto -mx-1 px-1 flex-1 min-h-[120px] -mt-1 divide-y divide-border">
                            {isLoading ? <Loading /> : data.length === 0 ? <Empty text={`No ${label}s found`} /> : data.map((p) => (
                                <button key={p.id} onClick={() => { onPick(p); onOpenChange(false); }}
                                    className="w-full flex items-center justify-between gap-3 py-3.5 px-2.5 hover:bg-muted active:bg-muted transition-colors text-left">
                                    <span className="min-w-0">
                                        <span className="block font-medium leading-snug break-words">{p.name}{isRetailer && p.owner_name && <span className="font-normal text-ink-2"> | {p.owner_name}</span>}</span>
                                        <span className="block text-xs text-muted-foreground truncate">{[p.mobile, isRetailer && p.address].filter(Boolean).join(' | ')}</span>
                                    </span>
                                    <span className="text-sm tabular-nums text-muted-foreground flex-shrink-0">{rupee(p.balance)}</span>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
