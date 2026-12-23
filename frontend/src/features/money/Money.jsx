import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, ReceiptIndianRupee, Truck, Wallet, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Card, Chip, DateRangeField, Empty, Field, Loading, ModeToggle, PageHeader, rangeText } from '@/shared/components';
import { useSort } from '@/shared/hooks/useSort';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import { balanceClass, confirmBalance } from '@/shared/lib/money';
import { get, post } from '@/shared/api/client';
import { MODE_LABEL, monthStartISO, rupee, shortDate, toPaise, todayISO } from '@/shared/lib/format';
import { useSave } from '@/shared/api/queries';
import { askConfirm } from '@/shared/lib/confirm';

const PURPOSE = {
    repair: 'Repair', sale: 'Parts bill', retailer_payment: 'Retailer payment', purchase: 'Purchase',
    supplier_payment: 'Supplier payment', expense: 'Expense', opening: 'Opening balance', opening_fix: 'Opening balance corrected', reversal: 'Cancelled',
    owner_in: 'Owner added money', owner_out: 'Owner took money', transfer: 'Transfer',
};

/** Owner's own money in or out of Cash / GPay. */
function OwnerMoneyDialog({ open, onOpenChange }) {
    const [f, setF] = useState({ direction: 'in', mode: 'cash', amount: '', note: '' });
    const amount = toPaise(f.amount);
    const save = useSave(() => post('/payments/owner', { ...f, amount }), {
        success: 'Saved', onDone: () => { onOpenChange(false); setF({ direction: 'in', mode: 'cash', amount: '', note: '' }); },
    });
    const submit = async () => {
        if (f.direction === 'out' && !(await confirmBalance(f.mode, amount))) return;
        save.mutate();
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Owner money</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        {[['in', 'Add money'], ['out', 'Take money']].map(([key, label]) => (
                            <button key={key} type="button" onClick={() => setF({ ...f, direction: key })}
                                className={cn('h-10 rounded-xl border text-sm font-medium', f.direction === key ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted')}>{label}</button>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{f.direction === 'in' ? 'Your own money put into the shop.' : 'Money you take out of the shop for yourself.'} Not counted as income or expense.</p>
                    <ModeToggle value={f.mode} onChange={(mode) => setF({ ...f, mode })} />
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="h-10" /></Field>
                    <Button loading={save.isPending} className="w-full h-10" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** Cash deposited into the bank (Cash -> GPay) or withdrawn (GPay -> Cash). */
function TransferDialog({ open, onOpenChange }) {
    const [f, setF] = useState({ from_mode: 'cash', amount: '', note: '' });
    const amount = toPaise(f.amount);
    const save = useSave(() => post('/payments/transfer', { ...f, amount }), {
        success: 'Transfer saved', onDone: () => { onOpenChange(false); setF({ from_mode: 'cash', amount: '', note: '' }); },
    });
    const submit = async () => {
        if (!(await confirmBalance(f.from_mode, amount))) return;
        save.mutate();
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Transfer</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        {[['cash', 'Cash → GPay'], ['gpay', 'GPay → Cash']].map(([key, label]) => (
                            <button key={key} type="button" onClick={() => setF({ ...f, from_mode: key })}
                                className={cn('h-10 rounded-xl border text-sm font-medium', f.from_mode === key ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted')}>{label}</button>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{f.from_mode === 'cash' ? 'Cash deposited into the bank / GPay.' : 'Money withdrawn from the bank as cash.'}</p>
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="h-10" /></Field>
                    <Button loading={save.isPending} className="w-full h-10" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save transfer</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// "Where the money went" bar: fixed colour order (checked for colour blindness); the rest is grey
const OUT_COLOURS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];

const PAGE = 100;

/** Computer: money in hand and one bar showing where the money went in these
 * dates (added up on the server, so every entry counts, not just those loaded). */
function MoneyHero({ summary, rangeLabel }) {
    const inHand = summary.modes.cash.balance + summary.modes.gpay.balance;
    const groups = {};
    (summary.out_by || []).forEach((o) => {
        const key = o.category || PURPOSE[o.purpose] || o.purpose;
        groups[key] = (groups[key] || 0) + o.amount;
    });
    const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]);
    const parts = sorted.slice(0, 5).map(([label, value], i) => ({ label, value, colour: OUT_COLOURS[i] }));
    const rest = sorted.slice(5).reduce((s, [, v]) => s + v, 0);
    if (rest > 0) parts.push({ label: 'Everything else', value: rest, colour: '#a3a3a3' });
    const out = parts.reduce((s, p) => s + p.value, 0);
    return (
        <section className="item-in bg-card rounded-3xl p-6 grid grid-cols-[minmax(220px,auto)_1fr] gap-10 items-center">
            <div>
                <p className="text-xs text-muted-foreground font-medium">Cash + GPay in hand</p>
                <p className={cn('text-5xl font-bold tabular-nums tracking-tight mt-1', balanceClass(inHand))}>{rupee(inHand)}</p>
                <p className="text-sm text-muted-foreground mt-1">Cash {rupee(summary.modes.cash.balance)} · GPay {rupee(summary.modes.gpay.balance)}</p>
            </div>
            <div className="min-w-0">
                <div className="flex items-baseline justify-between mb-2">
                    <p className="text-sm font-medium">Where the money went <span className="text-muted-foreground font-normal">· {rangeLabel}</span></p>
                    <p className="text-sm font-semibold tabular-nums">{rupee(out)}</p>
                </div>
                {out === 0 ? <p className="text-sm text-muted-foreground">No money went out in these dates.</p> : <>
                    <div className="flex h-3 rounded-full overflow-hidden gap-0.5 bg-muted" role="img" aria-label={parts.map((p) => `${p.label} ${rupee(p.value)}`).join(', ')}>
                        {parts.map((p) => <span key={p.label} title={`${p.label}: ${rupee(p.value)}`} style={{ width: `${(p.value / out) * 100}%`, background: p.colour }} className="h-full first:rounded-l-full last:rounded-r-full" />)}
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3">
                        {parts.map((p) => (
                            <span key={p.label} className="flex items-center gap-1.5 text-xs">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.colour }} aria-hidden="true" />
                                <span className="text-muted-foreground">{p.label}</span> <b className="tabular-nums">{rupee(p.value)}</b>
                            </span>
                        ))}
                    </div>
                </>}
            </div>
        </section>
    );
}

export default function Money() {
    const navigate = useNavigate();
    const [from, setFrom] = useState(monthStartISO());
    const [to, setTo] = useState(todayISO());
    const [mode, setMode] = useState('');
    const { data: summary, isLoading } = useQuery({ queryKey: ['/payments/summary', from, to], queryFn: () => get('/payments/summary', { date_from: from, date_to: to }) });
    const list = useInfiniteQuery({
        queryKey: ['/payments', from, to, mode],
        queryFn: ({ pageParam = 0 }) => get('/payments', { date_from: from, date_to: to, mode, skip: pageParam, limit: PAGE }),
        getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
        initialPageParam: 0,
    });
    const payments = list.data?.pages.flat() ?? [];
    const cancel = useSave((id) => post(`/payments/${id}/cancel`), { success: 'Cancelled with a reversing entry' });
    const [ownerOpen, setOwnerOpen] = useState(false);
    const [transferOpen, setTransferOpen] = useState(false);
    const desktop = useIsDesktop();
    const what = (p) => p.category || PURPOSE[p.purpose] || p.purpose;
    const { rows: sorted, th } = useSort(payments, {
        date: (p) => p.date, what: (p) => what(p).toLowerCase(), party: (p) => (p.party_name || '').toLowerCase(),
        mode: (p) => p.mode, amount: (p) => (p.direction === 'in' ? p.amount : -p.amount),
    }, ['what', 'party', 'mode']);
    const askCancel = async (p) => (await askConfirm({ title: 'Cancel this entry?', message: 'A reversing entry will be added and the balance goes back. The original stays in history.', confirmText: 'Cancel entry' })) && cancel.mutate(p.id);
    const canCancel = (p) => p.ref_type === 'payment' && !p.reversed && !p.reversal_of;

    return (
        <div className="space-y-3 lg:space-y-4">
            <PageHeader title="Money" subtitle="Cash and GPay" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Button variant="outline" onClick={() => navigate('/payments/pay-supplier')}><Truck className="w-4 h-4 mr-1" /> Pay supplier</Button>
                <Button variant="outline" onClick={() => navigate('/expenses/new')}><ReceiptIndianRupee className="w-4 h-4 mr-1" /> Expense</Button>
                <Button variant="outline" onClick={() => setOwnerOpen(true)}><Wallet className="w-4 h-4 mr-1" /> Owner money</Button>
                <Button variant="outline" onClick={() => setTransferOpen(true)}><ArrowLeftRight className="w-4 h-4 mr-1" /> Transfer</Button>
            </div>
            {desktop && summary && <MoneyHero summary={summary} rangeLabel={rangeText(from, to)} />}
            <DateRangeField from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Dates" />
            <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-5 lg:items-start">
            <div className="space-y-4 lg:sticky lg:top-0">
            {isLoading || !summary ? <Loading /> : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    {['cash', 'gpay'].map((m) => {
                        const s = summary.modes[m];
                        return (
                            <Card key={m} title={MODE_LABEL[m]}>
                                <div className="grid grid-cols-2 gap-y-1 text-sm">
                                    <span className="text-muted-foreground">Opening</span><span className={cn('text-right tabular-nums', balanceClass(s.opening))}>{rupee(s.opening)}</span>
                                    <span className="text-muted-foreground">Money in</span><span className="text-right tabular-nums text-green-700">+{rupee(s.in)}</span>
                                    <span className="text-muted-foreground">Money out</span><span className="text-right tabular-nums text-red-700">-{rupee(s.out)}</span>
                                    <span className="font-semibold pt-1 border-t border-border">Balance</span><span className={cn('text-right font-bold tabular-nums pt-1 border-t border-border', balanceClass(s.balance))}>{rupee(s.balance)}</span>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}
            {summary?.days?.length > 0 && (
                <Card title="By day">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-muted-foreground text-xs"><th className="text-left font-medium py-1">Date</th><th className="text-right font-medium pl-2">Cash in</th><th className="text-right font-medium pl-2">Cash out</th><th className="text-right font-medium pl-2">GPay in</th><th className="text-right font-medium pl-2">GPay out</th></tr></thead>
                            <tbody>
                                {summary.days.map((d) => (
                                    <tr key={d.date} className="border-t border-border tabular-nums">
                                        <td className="py-1.5 whitespace-nowrap">{shortDate(d.date).replace(/ \d{4}$/, '')}</td>
                                        <td className="text-right pl-2 text-green-700">{rupee(d.cash.in)}</td><td className="text-right pl-2 text-red-700">{rupee(d.cash.out)}</td>
                                        <td className="text-right pl-2 text-green-700">{rupee(d.gpay.in)}</td><td className="text-right pl-2 text-red-700">{rupee(d.gpay.out)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
            </div>
            <Card title="Entries" action={<div className="flex gap-1.5"><Chip active={!mode} onClick={() => setMode('')}>All</Chip><Chip active={mode === 'cash'} onClick={() => setMode('cash')}>Cash</Chip><Chip active={mode === 'gpay'} onClick={() => setMode('gpay')}>GPay</Chip></div>}>
                {payments.length === 0 ? <Empty text="No entries in these dates." /> : desktop ? (
                    <div className="-mx-4 -mb-4 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs text-muted-foreground border-y border-border">
                                <tr>{th('date', 'Date')}{th('what', 'What')}{th('party', 'Party')}{th('mode', 'Mode')}<th className="p-3 text-left font-medium">Note</th>{th('amount', 'Amount', true)}<th className="p-3 w-24"><span className="sr-only">Cancel</span></th></tr>
                            </thead>
                            <tbody>
                                {sorted.map((p) => (
                                    <tr key={p.id} className={cn('item-in border-t border-border first:border-0 hover:bg-muted/40', (p.reversed || p.reversal_of) && 'opacity-60')}>
                                        <td className="p-3 whitespace-nowrap">{shortDate(p.date)}</td>
                                        <td className="p-3 font-medium whitespace-nowrap">{what(p)}{p.reversed ? ' (cancelled)' : ''}</td>
                                        <td className="p-3 whitespace-nowrap">{p.party_name || '-'}</td>
                                        <td className="p-3"><span className="text-xs font-medium px-2 py-0.5 rounded-full bg-secondary">{MODE_LABEL[p.mode]}</span></td>
                                        <td className="p-3 text-muted-foreground max-w-[220px] truncate">{p.note || ''}</td>
                                        <td className={cn('p-3 text-right font-semibold tabular-nums whitespace-nowrap', p.direction === 'in' ? 'text-green-700' : 'text-red-700')}>{p.direction === 'in' ? '+' : '-'}{rupee(p.amount)}</td>
                                        <td className="p-3 text-right">{canCancel(p) && <button className="text-xs text-destructive font-medium inline-flex items-center gap-0.5" onClick={() => askCancel(p)}><X size={12} /> Cancel</button>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {payments.map((p) => (
                            <div key={p.id} className={`py-2.5 flex justify-between gap-3 ${p.reversed || p.reversal_of ? 'opacity-60' : ''}`}>
                                <div className="min-w-0">
                                    <p className="font-medium truncate">{p.category || PURPOSE[p.purpose] || p.purpose}{p.party_name ? ` · ${p.party_name}` : ''}{p.reversed ? ' (cancelled)' : ''}</p>
                                    <p className="text-xs text-muted-foreground truncate">{shortDate(p.date)} · {MODE_LABEL[p.mode]}{p.note ? ` · ${p.note}` : ''}</p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                    <p className={`font-semibold tabular-nums ${p.direction === 'in' ? 'text-green-700' : 'text-red-700'}`}>{p.direction === 'in' ? '+' : '-'}{rupee(p.amount)}</p>
                                    {p.ref_type === 'payment' && !p.reversed && !p.reversal_of && (
                                        <button className="text-xs text-destructive font-medium inline-flex items-center gap-0.5"
                                            onClick={async () => (await askConfirm({ title: 'Cancel this entry?', message: 'A reversing entry will be added and the balance goes back. The original stays in history.', confirmText: 'Cancel entry' })) && cancel.mutate(p.id)}><X size={12} /> Cancel</button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {list.hasNextPage && (
                    <div className="text-center mt-4">
                        <Button variant="outline" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>Load more</Button>
                    </div>
                )}
            </Card>
            </div>
            <OwnerMoneyDialog open={ownerOpen} onOpenChange={setOwnerOpen} />
            <TransferDialog open={transferOpen} onOpenChange={setTransferOpen} />
        </div>
    );
}
