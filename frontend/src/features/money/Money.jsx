import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ChevronDown, ChevronRight, ReceiptIndianRupee, Truck, Wallet } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Badge, Bar, Card, Chip, CardsLoading, CountUp, DateRangeField, Empty, EntrySheet, Field, Fold, Hint, ListBody, ListLoading, ModeToggle, PageHeader, Segmented, TableLoading, cardAction, rangeText } from '@/shared/components';
import { useSort } from '@/shared/hooks/useSort';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { cn } from '@/shared/lib/utils';
import { balanceClass, confirmBalance } from '@/shared/lib/money';
import { MODE_LABEL, dateTime, monthStartISO, rupee, shortDate, toPaise, todayISO } from '@/shared/lib/format';
import { useCancelPayment, useMoneySummary, useOwnerMoney, usePayments, useTransfer } from '@/features/money/api';
import { partyPath } from '@/features/parties/api';
import { askConfirm } from '@/shared/lib/confirm';

const PURPOSE = {
    repair: 'Repair', sale: 'Sale', retailer_payment: 'Payment received', purchase: 'Purchase',
    supplier_payment: 'Payment paid', expense: 'Expense', opening: 'Opening balance', opening_fix: 'Opening balance corrected', reversal: 'Cancelled',
    owner_in: 'Owner added money', owner_out: 'Owner took money', transfer: 'Transfer',
};
const what = (p) => p.category || PURPOSE[p.purpose] || p.purpose;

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
                    <Segmented label="Add or take money" options={[['in', 'Add money'], ['out', 'Take money']]} value={f.direction} onChange={(direction) => setF({ ...f, direction })} />
                    <p className="text-[13px] text-muted-foreground">{f.direction === 'in' ? 'Your own money put into the shop.' : 'Money you take out of the shop for yourself.'} Not counted as income or expense.</p>
                    <ModeToggle value={f.mode} onChange={(mode) => setF({ ...f, mode })} />
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
                    <div>
                        <Hint>{!(amount > 0) && 'Enter the amount to save.'}</Hint>
                        <Button loading={save.isPending} className="w-full h-10" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save</Button>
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
                    <Segmented label="Which way" options={[['cash', 'Cash → GPay'], ['gpay', 'GPay → Cash']]} value={f.from_mode} onChange={(from_mode) => setF({ ...f, from_mode })} />
                    <p className="text-[13px] text-muted-foreground">{f.from_mode === 'cash' ? 'Cash deposited into the bank / GPay.' : 'Money withdrawn from the bank as cash.'}</p>
                    <Field label="Amount"><AmountInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
                    <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
                    <div>
                        <Hint>{!(amount > 0) && 'Enter the amount to save.'}</Hint>
                        <Button loading={save.isPending} className="w-full h-10" disabled={!(amount > 0) || save.isPending} onClick={submit}>Save transfer</Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** One money figure of Cash or GPay: grey when nothing moved. */
function Figure({ value, tone, strong }) {
    return <span className={cn('text-right tabular-nums', strong && 'font-semibold', value === 0 ? 'text-muted-foreground' : tone)}>{rupee(value)}</span>;
}

/** Computer: money in hand on the midnight card with how it came about, and beside
 * it where the money went in these dates, biggest first (added up on the server,
 * so every entry counts, not just those loaded). Each bar is its share of all the
 * money out. */
function MoneyHero({ summary, rangeLabel }) {
    const { cash, gpay } = summary.modes;
    const inHand = cash.balance + gpay.balance;
    const groups = {};
    (summary.out_by || []).forEach((o) => {
        const key = o.category || PURPOSE[o.purpose] || o.purpose;
        groups[key] = (groups[key] || 0) + o.amount;
    });
    const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]);
    const rest = sorted.slice(5).reduce((s, [, v]) => s + v, 0);
    const parts = [...sorted.slice(0, 5), ...(rest > 0 ? [['Everything else', rest]] : [])];
    const out = parts.reduce((s, [, v]) => s + v, 0);
    return (
        <div className="grid grid-cols-[minmax(340px,440px)_minmax(0,1fr)] gap-5">
            <Card hero className="lg:p-6 flex flex-col">
                <p className="text-[13px] font-medium text-brand">Cash + GPay in hand</p>
                <p className={cn('text-[36px] leading-[44px] font-bold tabular-nums tracking-[-0.025em] mt-0.5', balanceClass(inHand), inHand === 0 && 'text-muted-foreground')}>
                    <CountUp value={inHand} format={rupee} step={100} />
                </p>
                <div className="grid grid-cols-[1fr_auto_auto] gap-x-7 gap-y-1.5 mt-auto pt-4 text-sm">
                    <span /><span className="text-right text-[13px] font-medium text-ink-2">Cash</span><span className="text-right text-[13px] font-medium text-ink-2">GPay</span>
                    <span className="text-muted-foreground">Opening</span><Figure value={cash.opening} tone={balanceClass(cash.opening)} /><Figure value={gpay.opening} tone={balanceClass(gpay.opening)} />
                    <span className="text-muted-foreground">Money in</span><Figure value={cash.in} tone="text-success" /><Figure value={gpay.in} tone="text-success" />
                    <span className="text-muted-foreground">Money out</span><Figure value={cash.out} /><Figure value={gpay.out} />
                    <span aria-hidden="true" className="col-span-3 h-px bg-border my-1" />
                    <span className="font-medium">Balance</span><Figure value={cash.balance} tone={balanceClass(cash.balance)} strong /><Figure value={gpay.balance} tone={balanceClass(gpay.balance)} strong />
                </div>
                {(cash.balance < 0 || gpay.balance < 0) && <p className="mt-2 text-[13px] text-destructive">{[cash.balance < 0 && 'Cash', gpay.balance < 0 && 'GPay'].filter(Boolean).join(' and ')} below zero</p>}
            </Card>
            <Card title="Where the money went" className="lg:p-6" action={<span className="text-[13px] text-muted-foreground">{rangeLabel} · <b className="font-semibold text-foreground tabular-nums">{rupee(out)}</b></span>}>
                {out === 0 ? <p className="text-sm text-muted-foreground">No money went out in these dates.</p> : (
                    <div className="space-y-3 pt-0.5">
                        {parts.map(([label, value]) => (
                            <div key={label}>
                                <p className="flex justify-between gap-3 text-sm mb-1.5"><span className="truncate text-ink-2">{label}</span><span className="font-medium tabular-nums">{rupee(value)}</span></p>
                                <Bar value={value} total={out} />
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
}

/** Phone: Cash and GPay balances side by side on the midnight card; opening, in and out on tap. */
function PhoneBalances({ summary }) {
    const [open, setOpen] = useState(false);
    return (
        <Card hero title={<span className="flex items-center gap-1.5 text-[13px] font-medium text-brand"><Wallet size={14} aria-hidden="true" /> Cash and GPay in hand</span>}
            action={<button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={cn(cardAction, 'text-foreground hover:bg-muted active:bg-muted')}>
                {open ? 'Hide' : 'Details'} <ChevronDown size={15} className={cn('transition-transform duration-200', open && 'rotate-180')} aria-hidden="true" />
            </button>}>
            <div className="grid grid-cols-2 gap-2">
                {['cash', 'gpay'].map((m) => {
                    const x = summary.modes[m];
                    return (
                        <div key={m} className="rounded-xl bg-muted px-3 py-2.5 min-w-0">
                            <p className="text-xs text-ink-2 font-medium">{MODE_LABEL[m]}</p>
                            <p className={cn('text-[22px] leading-7 font-semibold tabular-nums', balanceClass(x.balance), x.balance === 0 && 'text-muted-foreground')}>
                                <CountUp value={x.balance} format={rupee} step={100} />
                            </p>
                            {x.balance < 0 && <p className="text-xs text-destructive">Below zero</p>}
                            <Fold open={open} className="pt-2">
                                <div className="pt-2 border-t border-border grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-[13px]">
                                    <span className="text-ink-2">Opening</span><Figure value={x.opening} tone={balanceClass(x.opening)} />
                                    <span className="text-ink-2">In</span><Figure value={x.in} tone="text-success" />
                                    <span className="text-ink-2">Out</span><Figure value={x.out} />
                                </div>
                            </Fold>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}

/** Cash and GPay in and out, one line a day (computer: with the totals under it). */
function DaysTable({ summary, totals = false }) {
    const line = (x) => [[x.cash.in, true], [x.cash.out], [x.gpay.in, true], [x.gpay.out]].map(([v, isIn], i) => (
        <td key={i} className={cn('px-2 text-right whitespace-nowrap', !v ? 'text-placeholder' : isIn ? 'text-success' : 'text-foreground')}>{v ? rupee(v) : '-'}</td>
    ));
    return (
        <table className="data-table in-card tabular-nums">
            <thead>
                <tr>
                    <th scope="col" className="px-2">Date</th>
                    <th scope="col" className="px-2 text-right">Cash in</th>
                    <th scope="col" className="px-2 text-right">Cash out</th>
                    <th scope="col" className="px-2 text-right">GPay in</th>
                    <th scope="col" className="px-2 text-right">GPay out</th>
                </tr>
            </thead>
            <tbody>
                {summary.days.map((d) => (
                    <tr key={d.date}>
                        <td className="px-2 whitespace-nowrap text-ink-2">{totals ? shortDate(d.date) : shortDate(d.date).replace(/ \d{4}$/, '')}</td>
                        {line(d)}
                    </tr>
                ))}
            </tbody>
            {totals && <tfoot><tr><td className="px-2">Total</td>{line(summary.modes)}</tr></tfoot>}
        </table>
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

const ACTIONS = [
    ['supplier', 'Pay supplier', Truck], ['expense', 'Expense', ReceiptIndianRupee],
    ['owner', 'Owner money', Wallet], ['transfer', 'Transfer', ArrowLeftRight],
];

export default function Money() {
    const navigate = useNavigate();
    const desktop = useIsDesktop();
    const [from, setFrom] = useState(monthStartISO());
    const [to, setTo] = useState(todayISO());
    const [mode, setMode] = useState('');
    const query = useMoneySummary({ from, to });
    const summary = query.data;
    const list = usePayments({ from, to, mode });
    const payments = list.data?.pages.flat() ?? [];
    const cancel = useCancelPayment('Cancelled with a reversing entry');
    const [ownerOpen, setOwnerOpen] = useState(false);
    const [transferOpen, setTransferOpen] = useState(false);
    const [daysOpen, setDaysOpen] = useState(false); // phone: By day starts folded
    const [show, setShow] = useState('entries'); // computer: entries or by day
    const [opened, setOpened] = useState(null); // the entry whose details are open
    const { rows: sorted, th } = useSort(payments, {
        date: (p) => p.date, what: (p) => what(p).toLowerCase(), party: (p) => (p.party_name || '').toLowerCase(),
        mode: (p) => p.mode, amount: (p) => (p.direction === 'in' ? p.amount : -p.amount),
    }, ['what', 'party', 'mode']);

    const askCancel = async (p) => {
        const yes = await askConfirm({ title: 'Cancel this entry?', message: 'A reversing entry will be added and the balance goes back. The original stays in history.', confirmText: 'Cancel entry' });
        if (!yes) return;
        setOpened(null);
        cancel.mutate(p.id);
    };
    const canCancel = (p) => p.ref_type === 'payment' && !p.reversed && !p.reversal_of;
    // Where an entry comes from: its bill, purchase or repair, else the account it belongs to
    const source = (p) => {
        const [text, to_] = {
            sale: ['Open bill', `/sales/${p.ref_id}`], purchase: ['Open purchase', `/purchases/${p.ref_id}`], repair: ['Open repair', `/repairs/${p.ref_id}`],
        }[p.ref_type] || (p.party_id ? ['Open ledger', `${partyPath(p.party_type)}/${p.party_id}`] : []);
        return to_ && { text, go: () => navigate(to_) };
    };
    const openEntry = (p) => setOpened({
        title: what(p), amount: <EntryAmount p={p} className="font-bold" />, cancelled: p.reversed,
        rows: [[p.party_type === 'supplier' ? 'Supplier' : 'Retailer', p.party_name], ['Date', shortDate(p.date)], ['Saved', dateTime(p.created_at)], ['By', MODE_LABEL[p.mode]], ['Note', p.note]],
        open: source(p), cancel: canCancel(p) && { text: 'Cancel entry', go: () => askCancel(p) },
    });
    const runAction = {
        supplier: () => navigate('/payments/pay-supplier'), expense: () => navigate('/expenses/new'),
        owner: () => setOwnerOpen(true), transfer: () => setTransferOpen(true),
    };
    const dates = <DateRangeField from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} title="Dates" className={desktop ? 'w-72' : undefined} />;
    const modeChips = (
        <div className="flex gap-1.5" role="group" aria-label="Cash or GPay">
            {[['', 'All'], ['cash', 'Cash'], ['gpay', 'GPay']].map(([key, label]) => <Chip key={key} active={mode === key} onClick={() => setMode(key)}>{label}</Chip>)}
        </div>
    );
    const entries = (
        <ListBody query={list} id={from + to + mode} count={payments.length} flush={desktop} error="Couldn't load the entries."
            loading={desktop ? <TableLoading bare cols={6} right={1} /> : <ListLoading box="-mx-4 -my-1" />} empty={<Empty icon={Wallet} text="No entries in these dates." />}>
            {desktop ? (
                <table className="data-table in-card">
                    <thead>
                        <tr>{th('date', 'Date')}{th('what', 'What')}{th('party', 'Party')}{th('mode', 'Mode')}<th scope="col">Note</th>{th('amount', 'Amount', true)}</tr>
                    </thead>
                    <tbody>
                        {sorted.map((p) => (
                            <tr key={p.id} onClick={() => openEntry(p)} className="item-in transition-colors hover:bg-muted cursor-pointer">
                                <td className="whitespace-nowrap text-ink-2">{shortDate(p.date)}</td>
                                <td className="font-medium whitespace-nowrap">
                                    {/* Keyboard: Enter on the name opens the entry, like a click on the row */}
                                    <button type="button" className="rounded" onClick={(e) => { e.stopPropagation(); openEntry(p); }}>{what(p)}</button>
                                    {p.reversed && <Badge className="ml-2 align-middle">Cancelled</Badge>}
                                </td>
                                <td className="max-w-0 w-2/5 truncate">{p.party_name || <span className="text-placeholder">-</span>}</td>
                                <td><Badge>{MODE_LABEL[p.mode]}</Badge></td>
                                <td className="text-muted-foreground max-w-0 w-3/5 truncate">{p.note || ''}</td>
                                <td className="text-right"><EntryAmount p={p} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            ) : (
                <div className="divide-y divide-border -mx-4 -my-1">
                    {payments.map((p) => (
                        <button key={p.id} type="button" onClick={() => openEntry(p)} className="item-in w-full min-h-14 px-4 py-2.5 flex justify-between items-center gap-3 text-left transition-colors active:bg-muted">
                            <span className="min-w-0">
                                <span className="block text-[15px] font-medium truncate">{what(p)}{p.party_name ? ` · ${p.party_name}` : ''}</span>
                                <span className="block text-[13px] text-muted-foreground truncate">{shortDate(p.date)} · {MODE_LABEL[p.mode]}{p.note ? ` · ${p.note}` : ''}</span>
                            </span>
                            <span className="flex items-center gap-1 flex-shrink-0">
                                <span className="text-right">
                                    <EntryAmount p={p} className="block text-[15px]" />
                                    {p.reversed && <span className="block text-xs text-muted-foreground">Cancelled</span>}
                                </span>
                                <ChevronRight size={16} className="text-muted-foreground -mr-1" aria-hidden="true" />
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </ListBody>
    );

    return (
        <div className="space-y-3 lg:space-y-5">
            <PageHeader title="Money" subtitle="Cash and GPay" actions={desktop && dates} />
            <div className="grid grid-cols-4 gap-2 lg:gap-3">
                {ACTIONS.map(([key, label, Icon]) => (
                    <button key={key} type="button" onClick={runAction[key]}
                        className="pressable lg:lift flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1.5 lg:gap-3 rounded-2xl bg-card border border-border pt-3 pb-2.5 lg:p-2.5 hover:border-input active:bg-muted">
                        <span className="w-10 h-10 lg:w-9 lg:h-9 rounded-full bg-brand-soft text-brand-ink flex items-center justify-center flex-shrink-0">
                            <Icon size={19} aria-hidden="true" />
                        </span>
                        <span className="text-xs lg:text-sm font-medium text-center leading-tight">{label}</span>
                    </button>
                ))}
            </div>
            {!desktop && dates}

            <ListBody query={query} id={from + to} count={summary ? 1 : 0} error="Couldn't load Cash and GPay." className="space-y-3"
                loading={desktop ? <CardsLoading className="grid gap-5 grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:space-y-0" hero="h-[339px]" cards={[['', 7]]} /> : <CardsLoading hero="h-32" cards={[['h-[53px]', 0]]} />}>
                {summary && desktop && <MoneyHero summary={summary} rangeLabel={rangeText(from, to) || 'All dates'} />}
                {summary && !desktop && <PhoneBalances summary={summary} />}
                {summary?.days?.length > 0 && !desktop && (
                    <Card title="By day" action={(
                        <button type="button" onClick={() => setDaysOpen((v) => !v)} aria-expanded={daysOpen} className={cardAction}>
                            {daysOpen ? 'Hide' : `Show ${summary.days.length} ${summary.days.length === 1 ? 'day' : 'days'}`} <ChevronDown size={15} className={cn('transition-transform duration-200', daysOpen && 'rotate-180')} aria-hidden="true" />
                        </button>
                    )}>
                        <div className="-mx-4 -mb-4"><Fold open={daysOpen} className="overflow-x-auto"><DaysTable summary={summary} /></Fold></div>
                    </Card>
                )}
            </ListBody>

            {desktop ? (
                <section className="item-in rounded-2xl bg-card border border-border overflow-clip">
                    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                        <Segmented tabs label="Entries or by day" value={show} onChange={setShow} options={[['entries', 'Entries'], ['days', 'By day']]} />
                        {show === 'entries' && modeChips}
                    </div>
                    {show === 'entries' ? entries : summary?.days?.length > 0 ? <DaysTable summary={summary} totals /> : <Empty icon={Wallet} text="No entries in these dates." />}
                </section>
            ) : <Card title="Entries" action={modeChips}>{entries}</Card>}

            <EntrySheet entry={opened} onClose={() => setOpened(null)} />
            <OwnerMoneyDialog open={ownerOpen} onOpenChange={setOwnerOpen} />
            <TransferDialog open={transferOpen} onOpenChange={setTransferOpen} />
        </div>
    );
}
