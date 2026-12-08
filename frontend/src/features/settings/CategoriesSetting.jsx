import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Checkbox } from '@/shared/ui/checkbox';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Field } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { del, get, post, put } from '@/shared/api/client';
import { useSave } from '@/shared/api/queries';
import { askConfirm } from '@/shared/lib/confirm';

/** Categories: add, rename, delete (only if unused), with Mark / Quality ticks. */
export function CategoriesSetting() {
    const { data: cats = [] } = useQuery({ queryKey: ['/catalog/categories'], queryFn: () => get('/catalog/categories') });
    const [form, setForm] = useState(null); // { key?, label, has_mark, has_quality }
    const save = useSave(() => (form.key
        ? put(`/catalog/categories/${form.key}`, { label: form.label, has_mark: form.has_mark, has_quality: form.has_quality })
        : post('/catalog/categories', { label: form.label, has_mark: form.has_mark, has_quality: form.has_quality })),
    { success: 'Category saved', onDone: () => setForm(null) });
    const remove = useSave((key) => del(`/catalog/categories/${key}`), { success: 'Category deleted' });
    const tick = (field, label, locked) => (
        <label className={cn('flex items-center gap-2 text-sm', locked && 'opacity-60')}>
            <Checkbox checked={!!form[field]} disabled={locked} onCheckedChange={(v) => setForm({ ...form, [field]: !!v })} /> {label}
        </label>
    );
    return (
        <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Part groups in Stock and Prices. Mark = brand of the part (Mercury, Ticon...). Quality = AAA, OLED...</p>
            {cats.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-2 py-2 border-b border-border last:border-0">
                    <div className="min-w-0">
                        <p className="font-semibold">{c.label}</p>
                        <p className="text-xs text-muted-foreground">{[c.has_mark && 'Mark', c.has_quality && 'Quality'].filter(Boolean).join(' + ') || 'No mark or quality'}</p>
                    </div>
                    <div className="flex gap-1">
                        <button type="button" aria-label={`Edit ${c.label}`} onClick={() => setForm({ ...c })} className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-primary"><Pencil size={16} /></button>
                        <button type="button" aria-label={`Delete ${c.label}`} disabled={c.in_use || remove.isPending}
                            title={c.in_use ? 'Used by stock or prices' : 'Delete'}
                            onClick={async () => (await askConfirm({ title: `Delete ${c.label}?`, message: 'This category is not used by any part.', confirmText: 'Delete' })) && remove.mutate(c.key)}
                            className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground disabled:opacity-30"><Trash2 size={16} /></button>
                    </div>
                </div>
            ))}
            {form ? (
                <div className="rounded-xl border border-border p-3 space-y-3">
                    <Field label={form.key ? 'Rename category' : 'New category'}>
                        <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Speaker" className="h-11" autoFocus />
                    </Field>
                    <div className="flex gap-4">{tick('has_mark', 'Has Mark', form.in_use)}{tick('has_quality', 'Has Quality', form.in_use)}</div>
                    {form.in_use && <p className="text-xs text-muted-foreground">Mark / Quality can't change while stock or prices use this category.</p>}
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                        <Button loading={save.isPending} disabled={!form.label?.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
                    </div>
                </div>
            ) : (
                <Button variant="outline" className="w-full" onClick={() => setForm({ label: '', has_mark: false, has_quality: false })}><Plus className="w-4 h-4 mr-1" /> Add category</Button>
            )}
        </div>
    );
}
