import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Banknote, ChevronDown, ReceiptIndianRupee, Truck, Wallet, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Badge, Card, Chip, DateRangeField, Empty, Field, Loading, LoadError, ModeToggle, PageHeader, rangeText } from '@/shared/components';
import { useSort } from '@/shared/hooks/useSort';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import { balanceClass, confirmBalance } from '@/shared/lib/money';
import { MODE_LABEL, monthStartISO, rupee, shortDate, toPaise, todayISO } from '@/shared/lib/format';
import { useCancelPayment, useMoneySummary, useOwnerMoney, usePayments, useTransfer } from '@/features/money/api';
import { askConfirm } from '@/shared/lib/confirm';

const PURPOSE = {
    repair: 'Repair', sale: 'Sale', retailer_payment: 'Payment received', purchase: 'Purchase',
    supplier_payment: 'Payment paid', expense: 'Expense', opening: 'Opening balance', opening_fix: 'Opening balance corrected', reversal: 'Cancelled',
    owner_in: 'Owner added money', owner_out: 'Owner took money', transfer: 'Transfer',
};

/** Two choices side by side (like the Cash / GPay switch). */
function TwoWay({ label, options, value, onChange }) {
    return (
        <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
            {options.map(([key, text]) => (
                <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}
                    className={cn('h-10 rounded-xl border text-sm font-medium transition-colors',
                        value === key ? 'bg-primary-soft text-primary border-primary' : 'bg-card border-input hover:bg-muted')}>{text}</button>
            ))}
        </div>
    );
}

/** Under a turned-off Save button: what is still missing. */
function Missing({ text }) {
    return text ? <p className="text-[13px] text-muted-foreground text-center mt-2">{text}</p> : null;
}

/** Owner's own money in or out of Cash / GPay. */
function OwnerMoneyDialog({ open, onOpenChange }) {
    const [f, setF] = useState({ direction: 'in', mode: 'cash', amount: '', note: '' });
    const amount = toPaise(f.amount);
    const save = useOwnerMoney(() => { onOpenChange(false); setF({ direction: 'in', mode: 'cash', amount: '', note: '' }); });
    const submit = async () => {
        if (f.direction === 'out' && !(await confirmBalance(f.mode, amount))) return;
        save.mutate({ ...f, amount });
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Owner money</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <TwoWay label="Add or take money" options={[['in', 'Add money'], ['out', 'Take money']]} value={f.direction} onChange={(direction) => setF({ ...f, direction })} />
                    <p className="text-[13px] text-muted-foreground">{f.direction === 'in' ? 'Your own money put into the shop.' : 'Money you take out of the shop for yourself.'} Not counted as income or expense.</p>
                    <ModeToggle value={f.mode} onChange={(mode) => setF({ ...f, mode })} />
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
                    <div>
                        <Button loading={save.isPending} className="w-full" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save</Button>
                        <Missing text={!(amount > 0) && 'Enter the amount to save.'} />
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** Cash deposited into the bank (Cash -> GPay) or withdrawn (GPay -> Cash). */
function TransferDialog({ open, onOpenChange }) {
    const [f, setF] = useState({ from_mode: 'cash', amount: '', note: '' });
    const amount = toPaise(f.amount);
    const save = useTransfer(() => { onOpenChange(false); setF({ from_mode: 'cash', amount: '', note: '' }); });
    const submit = async () => {
        if (!(await confirmBalance(f.from_mode, amount))) return;
        save.mutate({ ...f, amount });
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Transfer</DialogTitle></DialogHeader>
                <div className="space-y-3">
                    <TwoWay label="Which way" options={[['cash', 'Cash → GPay'], ['gpay', 'GPay → Cash']]} value={f.from_mode} onChange={(from_mode) => setF({ ...f, from_mode })} />
                    <p className="text-[13px] text-muted-foreground">{f.from_mode === 'cash' ? 'Cash deposited into the bank / GPay.' : 'Money withdrawn from the bank as cash.'}</p>
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
                    <div>
                        <Button loading={save.isPending} className="w-full" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save transfer</Button>
                        <Missing text={!(amount > 0) && 'Enter the amount to save.'} />
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// "Where the money went" bar: black and grey shades (not the green / amber / red
// that mean good / warning / problem). Every part also has its name and amount.
const OUT_COLOURS = ['hsl(var(--foreground))', 'hsl(var(--foreground) / 0.65)', 'hsl(var(--foreground) / 0.42)', 'hsl(var(--foreground) / 0.25)', 'hsl(var(--foreground) / 0.12)'];
const REST_COLOUR = 'hsl(var(--input))';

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
    if (rest > 0) parts.push({ label: 'Everything else', value: rest, colour: REST_COLOUR });
    const out = parts.reduce((s, p) => s + p.value, 0);
    return (
        <section className="item-in bg-card border border-border rounded-2xl p-6 grid grid-cols-[minmax(220px,auto)_1fr] gap-10 items-center">
            <div>
                <p className="text-[13px] text-muted-foreground font-medium">Cash + GPay in hand</p>
                <p className={cn('text-4xl leading-[44px] font-bold tabular-nums tracking-[-0.02em] mt-0.5', balanceClass(inHand), inHand === 0 && 'text-muted-foreground')}>{rupee(inHand)}</p>
                <p className="text-sm text-ink-2 mt-1 tabular-nums">Cash {rupee(summary.modes.cash.balance)} · GPay {rupee(summary.modes.gpay.balance)}</p>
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
                            <span key={p.label} className="flex items-center gap-1.5 text-[13px]">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.colour }} aria-hidden="true" />
                                <span className="text-ink-2">{p.label}</span> <b className="tabular-nums font-semibold">{rupee(p.value)}</b>
                            </span>
                        ))}
                    </div>
                </>}
            </div>
        </section>
    );
}

/** Money in: green with +. Money out: ink with a real minus sign (not red: going out is normal). */
function EntryAmount({ p, className }) {
    const cancelled = p.reversed || p.reversal_of;
    return (
        <span className={cn('font-semibold tabular-nums whitespace-nowrap', cancelled ? 'text-muted-foreground' : p.direction === 'in' ? 'text-success' : 'text-foreground', p.reversed && 'line-through', className)}>
            {p.direction === 'in' ? '+' : '−'}{rupee(p.amount)}
        </span>
    );
}

/** One money figure in the Cash / GPay cards: grey when nothing moved. */
function Figure({ value, tone, strong }) {
    return (
        <span className={cn('text-right tabular-nums', strong && 'font-bold text-[15px]', value === 0 ? 'text-muted-foreground' : tone)}>{rupee(value)}</span>
    );
}

/** Phone: Cash and GPay balances side by side in one card; opening, in and out on tap. */
function PhoneBalances({ summary }) {
    const [open, setOpen] = useState(false);
    return (
        <Card title={<span className="flex items-center gap-2"><Wallet size={18} className="text-ink-2" aria-hidden="true" /> Cash and GPay</span>}
            action={<button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
                className="-my-2 -mr-2 h-9 px-2 rounded-lg text-[13px] font-medium text-primary inline-flex items-center gap-0.5 hover:bg-primary-soft">
                {open ? 'Hide' : 'Details'} <ChevronDown size={15} className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
            </button>}>
            <div className="grid grid-cols-2 gap-2">
                {['cash', 'gpay'].map((m) => {
                    const x = summary.modes[m];
                    return (
                        <div key={m} className="rounded-xl bg-muted px-3 py-2.5">
                            <p className="text-xs text-ink-2 font-medium">{MODE_LABEL[m]}</p>
                            <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', balanceClass(x.balance), x.balance === 0 && 'text-muted-foreground')}>{rupee(x.balance)}</p>
                            {x.balance < 0 && <p className="text-xs text-destructive">Below zero</p>}
                            {open && (
                                <div className="mt-2 pt-2 border-t border-border grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-[13px]">
                                    <span className="text-ink-2">Opening</span><Figure value={x.opening} tone={balanceClass(x.opening)} />
                                    <span className="text-ink-2">In</span><Figure value={x.in} tone="text-success" />
                                    <span className="text-ink-2">Out</span><Figure value={x.out} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}

const ACTIONS = [
    ['supplier', 'Pay supplier', Truck], ['expense', 'Expense', ReceiptIndianRupee],
    ['owner', 'Owner money', Wallet], ['transfer', 'Transfer', ArrowLeftRight],
];

export default function Money() {
    const navigate = useNavigate();
    const [from, setFrom] = useState(monthStartISO());
    const [to, setTo] = useState(todayISO());
    const [mode, setMode] = useState('');
    const { data: summary, isLoading, isError, refetch } = useMoneySummary({ from, to });
    const list = usePayments({ from, to, mode });
    const payments = list.data?.pages.flat() ?? [];
    const cancel = useCancelPayment('Cancelled with a reversing entry');
    const [ownerOpen, setOwnerOpen] = useState(false);
    const [transferOpen, setTransferOpen] = useState(false);
    const desktop = useIsDesktop();
    const [daysOpen, setDaysOpen] = useState(false); // phone: By day starts folded
    const what = (p) => p.category || PURPOSE[p.purpose] || p.purpose;
    const { rows: sorted, th } = useSort(payments, {
        date: (p) => p.date, what: (p) => what(p).toLowerCase(), party: (p) => (p.party_name || '').toLowerCase(),
        mode: (p) => p.mode, amount: (p) => (p.direction === 'in' ? p.amount : -p.amount),
    }, ['what', 'party', 'mode']);
    const askCancel = async (p) => (await askConfirm({ title: 'Cancel this entry?', message: 'A reversing entry will be added and the balance goes back. The original stays in history.', confirmText: 'Cancel entry' })) && cancel.mutate(p.id);
    const canCancel = (p) => p.ref_type === 'payment' && !p.reversed && !p.reversal_of;
    const runAction = {
        supplier: () => navigate('/payments/pay-supplier'), expense: () => navigate('/expenses/new'),
        owner: () => setOwnerOpen(true), transfer: () => setTransferOpen(true),
    };
    const cancelButton = (p) => (
        <button className="pressable h-9 px-2.5 -mr-2.5 rounded-lg text-[13px] text-destructive font-medium inline-flex items-center gap-1 hover:bg-destructive-soft"
            aria-label={`Cancel ${what(p)} ${rupee(p.amount)}`} onClick={() => askCancel(p)}>
            <X size={14} aria-hidden="true" /> Cancel
        </button>
    );
    const cancelledBadge = (p) => (p.reversed ? <Badge className="ml-1.5 align-middle">Cancelled</Badge> : null);

    return (
        <div className="space-y-3 lg:space-y-4">
            <PageHeader title="Money" subtitle="Cash and GPay" />
            <div className="grid grid-cols-4 gap-2">
                {ACTIONS.map(([key, label, Icon]) => (
                    <button key={key} type="button" onClick={runAction[key]}
                        className="pressable flex flex-col lg:flex-row items-center justify-center gap-1.5 lg:gap-2 rounded-2xl lg:rounded-xl bg-card border border-border pt-3 pb-2.5 lg:py-0 lg:h-10 hover:border-primary/40 lg:hover:bg-muted">
                        <span className="w-10 h-10 lg:w-auto lg:h-auto rounded-full bg-primary-soft lg:bg-transparent text-primary lg:text-ink-2 flex items-center justify-center">
                            <Icon size={19} className="lg:w-4 lg:h-4" aria-hidden="true" />
                        </span>
                        <span className="text-xs lg:text-sm font-medium text-center leading-tight">{label}</span>
                    </button>
                ))}
            </div>
            {desktop && summary && <MoneyHero summary={summary} rangeLabel={rangeText(from, to)} />}
            <DateRangeField from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Dates" />
            <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-5 lg:items-start">
            <div className="space-y-3 lg:space-y-4 lg:sticky lg:top-0">
            {isError && !summary ? <LoadError onRetry={refetch} text="Couldn't load Cash and GPay." /> : isLoading || !summary ? <Loading /> : !desktop ? <PhoneBalances summary={summary} /> : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    {['cash', 'gpay'].map((m) => {
                        const s = summary.modes[m];
                        return (
                            <Card key={m} title={<span className="flex items-center gap-2">{m === 'cash' ? <Banknote size={18} className="text-ink-2" aria-hidden="true" /> : <Wallet size={18} className="text-ink-2" aria-hidden="true" />}{MODE_LABEL[m]}</span>}>
                                <div className="grid grid-cols-2 gap-y-1.5 text-sm">
                                    <span className="text-ink-2">Opening</span><Figure value={s.opening} tone={balanceClass(s.opening)} />
                                    <span className="text-ink-2">Money in</span><Figure value={s.in} tone="text-success" />
                                    <span className="text-ink-2">Money out</span><Figure value={s.out} />
                                    <span className="font-semibold pt-2 mt-0.5 border-t border-border">Balance</span>
                                    <span className="pt-2 mt-0.5 border-t border-border text-right">
                                        <Figure value={s.balance} tone={balanceClass(s.balance)} strong />
                                        {s.balance < 0 && <span className="block text-xs text-destructive">Below zero</span>}
                                    </span>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}
            {summary?.days?.length > 0 && (
                <Card title="By day" className={!desktop && !daysOpen ? "pb-1" : undefined} action={!desktop && (
                    <button type="button" onClick={() => setDaysOpen((v) => !v)} aria-expanded={daysOpen}
                        className="-my-2 -mr-2 h-9 px-2 rounded-lg text-[13px] font-medium text-primary inline-flex items-center gap-0.5 hover:bg-primary-soft">
                        {daysOpen ? 'Hide' : `Show ${summary.days.length} ${summary.days.length === 1 ? 'day' : 'days'}`} <ChevronDown size={15} className={cn('transition-transform', daysOpen && 'rotate-180')} aria-hidden="true" />
                    </button>
                )}>
                    {(desktop || daysOpen) && (
                    <div className="-mx-4 lg:-mx-5 -mb-4 lg:-mb-5 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted text-[13px] text-ink-2">
                                <tr>
                                    <th scope="col" className="h-9 pl-4 lg:pl-5 pr-2 text-left font-medium">Date</th>
                                    <th scope="col" className="px-2 text-right font-medium whitespace-nowrap">Cash in</th>
                                    <th scope="col" className="px-2 text-right font-medium whitespace-nowrap">Cash out</th>
                                    <th scope="col" className="px-2 text-right font-medium whitespace-nowrap">GPay in</th>
                                    <th scope="col" className="pl-2 pr-4 lg:pr-5 text-right font-medium whitespace-nowrap">GPay out</th>
                                </tr>
                            </thead>
                            <tbody>
                                {summary.days.map((d) => (
                                    <tr key={d.date} className="h-10 border-t border-border tabular-nums">
                                        <td className="pl-4 lg:pl-5 pr-2 whitespace-nowrap text-ink-2">{shortDate(d.date).replace(/ \d{4}$/, '')}</td>
                                        {[[d.cash.in, true], [d.cash.out], [d.gpay.in, true], [d.gpay.out]].map(([v, isIn], i) => (
                                            <td key={i} className={cn('px-2 text-right whitespace-nowrap', i === 3 && 'pr-4 lg:pr-5', !v ? 'text-placeholder' : isIn ? 'text-success' : 'text-foreground')}>
                                                {v ? rupee(v) : '-'}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    )}
                </Card>
            )}
            </div>
            <Card title="Entries" action={<div className="flex gap-1.5"><Chip active={!mode} onClick={() => setMode('')}>All</Chip><Chip active={mode === 'cash'} onClick={() => setMode('cash')}>Cash</Chip><Chip active={mode === 'gpay'} onClick={() => setMode('gpay')}>GPay</Chip></div>}>
                {list.isError && !payments.length ? <LoadError onRetry={() => list.refetch()} text="Couldn't load the entries." />
                    : list.isLoading ? <Loading rows={3} />
                    : payments.length === 0 ? <Empty icon={Wallet} text="No entries in these dates." /> : desktop ? (
                    <div className="-mx-5 -mb-5 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted text-[13px] text-ink-2">
                                <tr>{th('date', 'Date')}{th('what', 'What')}{th('party', 'Party')}{th('mode', 'Mode')}<th scope="col" className="h-10 px-3 text-left font-medium">Note</th>{th('amount', 'Amount', true)}<th scope="col" className="px-3 w-28"><span className="sr-only">Cancel</span></th></tr>
                            </thead>
                            <tbody>
                                {sorted.map((p) => (
                                    <tr key={p.id} className="item-in h-11 border-t border-border hover:bg-muted/60">
                                        <td className="px-3 whitespace-nowrap text-ink-2">{shortDate(p.date)}</td>
                                        <td className="px-3 font-medium whitespace-nowrap">{what(p)}{cancelledBadge(p)}</td>
                                        <td className="px-3 whitespace-nowrap">{p.party_name || <span className="text-placeholder">-</span>}</td>
                                        <td className="px-3"><Badge>{MODE_LABEL[p.mode]}</Badge></td>
                                        <td className="px-3 text-muted-foreground max-w-[220px] truncate">{p.note || ''}</td>
                                        <td className="px-3 text-right"><EntryAmount p={p} /></td>
                                        <td className="px-3 text-right">{canCancel(p) && cancelButton(p)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="divide-y divide-border -my-1">
                        {payments.map((p) => (
                            <div key={p.id} className="min-h-14 py-2.5 flex justify-between items-center gap-3">
                                <div className="min-w-0">
                                    <p className="text-[15px] font-medium truncate">{what(p)}{p.party_name ? ` · ${p.party_name}` : ''}</p>
                                    <p className="text-[13px] text-muted-foreground truncate">{shortDate(p.date)} · {MODE_LABEL[p.mode]}{p.note ? ` · ${p.note}` : ''}</p>
                                    {p.reversed && <Badge className="mt-1">Cancelled</Badge>}
                                </div>
                                <div className="text-right flex-shrink-0 flex flex-col items-end">
                                    <EntryAmount p={p} className="text-[15px]" />
                                    {canCancel(p) && cancelButton(p)}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {list.hasNextPage && (
                    <div className="text-center mt-4">
                        <Button variant="outline" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>Load more</Button>
                    </div>
                )}
            </Card>
            </div>
            <OwnerMoneyDialog open={ownerOpen} onOpenChange={setOwnerOpen} />
            <TransferDialog open={transferOpen} onOpenChange={setTransferOpen} />
        </div>
    );
}
