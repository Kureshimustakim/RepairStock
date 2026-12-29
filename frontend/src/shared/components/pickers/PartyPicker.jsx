import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Store, Truck } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Empty, Field, Hint, ListBody, ListLoading, SearchBox } from '@/shared/components';
import { useDebounced } from '@/shared/hooks/useDebounced';
import { get, post } from '@/shared/api/client';
import { rupee } from '@/shared/lib/format';
import { keepRows, useSave } from '@/shared/api/queries';

const noParty = { name: '', owner_name: '', mobile: '' };

/** Pick a retailer or supplier, or add a new one on the spot. */
export function PartyPicker({ open, onOpenChange, type = 'retailer', onPick }) {
    const [q, setQ] = useState('');
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState(noParty);
    const dq = useDebounced(q);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const query = useQuery({ queryKey: [path, dq], queryFn: () => get(path, { q: dq }), placeholderData: keepRows([path]), enabled: open });
    const parties = query.data || [];
    const save = useSave(() => post(path, form), {
        onDone: (party) => { onPick(party); onOpenChange(false); },
    });
    const isRetailer = type === 'retailer';
    const label = isRetailer ? 'retailer' : 'supplier';
    const startNew = () => { setAdding(true); setForm({ ...noParty, name: q }); };
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    // It opens with the list, also when it was closed on the form for a new one
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) setAdding(false);
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent tall={!adding} className="sm:max-w-md flex flex-col">
                <DialogHeader><DialogTitle>{adding ? `New ${label}` : `Choose ${label}`}</DialogTitle></DialogHeader>
                {adding ? (
                    <div className="space-y-3">
                        <div className={isRetailer ? 'grid grid-cols-2 gap-2.5' : undefined}>
                            <Field label={isRetailer ? 'Shop name' : 'Name'}>
                                <Input value={form.name} onChange={set('name')} autoFocus autoComplete="off" autoCapitalize="words" />
                            </Field>
                            {isRetailer && (
                                <Field label="Owner (optional)">
                                    <Input value={form.owner_name} onChange={set('owner_name')} autoComplete="off" autoCapitalize="words" />
                                </Field>
                            )}
                        </div>
                        <Field label="Mobile">
                            <Input value={form.mobile} inputMode="tel" onChange={set('mobile')} autoComplete="off" />
                        </Field>
                        <div>
                            <Hint>{!form.name.trim() && `Enter the ${isRetailer ? 'shop name' : 'name'} to save.`}</Hint>
                            <div className="flex gap-2">
                                <Button variant="outline" className="flex-1 h-10" onClick={() => setAdding(false)}>Back</Button>
                                <Button loading={save.isPending} className="flex-1 h-10" disabled={!form.name.trim() || save.isPending} onClick={() => save.mutate()}>Save {label}</Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Search and + New on one row */}
                        <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0"><SearchBox value={q} onChange={setQ} placeholder={isRetailer ? 'Shop, owner or mobile' : `Search ${label}s`} autoFocus /></div>
                            <Button variant="outline" className="h-10 rounded-full px-3.5 flex-shrink-0" onClick={startNew}>
                                <Plus aria-hidden="true" /> New
                            </Button>
                        </div>
                        <div className="overflow-y-auto overscroll-contain -mx-2 flex-1 min-h-0 -mt-1">
                            <ListBody query={query} count={parties.length} className="divide-y divide-border" loading={<ListLoading box="" rowClass="px-3" />} error={`Couldn't load the ${label}s.`} empty={(
                                <Empty icon={isRetailer ? Store : Truck} text={q ? `No ${label} matches "${q}".` : `No ${label}s yet.`}>
                                    <Button variant="outline" onClick={startNew}><Plus aria-hidden="true" /> New {label}</Button>
                                </Empty>
                            )}>
                                {parties.map((p) => (
                                    <button key={p.id} type="button" onClick={() => { onPick(p); onOpenChange(false); }}
                                        className="w-full flex items-center justify-between gap-3 py-3 px-3 hover:bg-muted active:bg-muted transition-colors text-left">
                                        <span className="min-w-0">
                                            <span className="block font-medium leading-snug break-words">{p.name}{isRetailer && p.owner_name && <span className="font-normal text-ink-2"> | {p.owner_name}</span>}</span>
                                            <span className="block text-xs text-muted-foreground truncate">{[p.mobile, isRetailer && p.address].filter(Boolean).join(' | ')}</span>
                                        </span>
                                        <span className="text-sm tabular-nums text-muted-foreground flex-shrink-0">{rupee(p.balance)}</span>
                                    </button>
                                ))}
                            </ListBody>
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
