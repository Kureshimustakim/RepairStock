import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, MessageCircle, Pencil, Plus, Printer, Share2, Store, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Card, CardsLoading, Field, Fold, Hint, LineBoxes, LoadError, ModeToggle, PageHeader, SavedMark, StatusBadge } from '@/shared/components';
import { PartPicker } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { STATUS_DOT, STATUS_LABEL, STATUS_STYLE, dateTime, paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { getErrorMessage } from '@/shared/lib/errors';
import { useSoftChange } from '@/shared/lib/motion';
import { useShop } from '@/shared/api/queries';
import { fetchParty } from '@/features/parties/api';
import { fetchRepairPassword, useRepair, useRepairActions } from '@/features/repairs/api';
import { deliveryCheck } from '@/features/repairs/delivery';
import { accountMessage, openWhatsApp, readyMessage, tokenMessage } from '@/shared/native/whatsapp';
import { printPdf, sharePdf } from '@/shared/native/files';
import { askConfirm } from '@/shared/lib/confirm';
import RepairProgress from '@/features/repairs/RepairProgress';

const OPEN = ['received', 'in_repair', 'ready'];

function DocButtons({ path, fileName, title, phone }) {
    return (
        <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => sharePdf(path, fileName, title, phone)}><Share2 aria-hidden="true" /> Share {title.toLowerCase()}</Button>
            <Button variant="outline" onClick={() => printPdf(path, fileName)}><Printer aria-hidden="true" /> Print</Button>
        </div>
    );
}

/** id: given when shown outside its own address (the computer Repairs board).
 * startDeliver: open the Deliver box as soon as the repair loads. */
export default function RepairDetail({ id: idProp, startDeliver = false }) {
    const params0 = useParams();
    const id = idProp || params0.id;
    const [params] = useSearchParams();
    const { data: shop } = useShop();
    const { data: r, isError, refetch } = useRepair(id);
    const [soon, setSoon] = useState({}); // what was just changed: shown at once, until the saved repair is here
    const [picker, setPicker] = useState(false);
    const [note, setNote] = useState(null);
    const [estimateText, setEstimateText] = useState(null);
    const [deliverOpen, setDeliverOpen] = useState(false);
    const [finalText, setFinalText] = useState('');
    const [paid, setPaid] = useState('');
    const [mode, setMode] = useState('cash');
    const [password, setPassword] = useState(null);
    const [delivered, setDelivered] = useState(null);
    const [zeroAsked, setZeroAsked] = useState(false); // a Rs 0 delivery needs a second tap

    const { update, addPart, removePart, deliver, undoDeliver, returnPhone } = useRepairActions(id, {
        onDelivered: (res) => { setDeliverOpen(false); setDelivered(res); },
        onUndone: () => setDelivered(null),
    });

    useEffect(() => setZeroAsked(false), [finalText, deliverOpen]);
    useEffect(() => setSoon({}), [r]);
    const open = !!r && OPEN.includes(r.status);
    const box = useSoftChange(open ? 'open' : r?.status, !r); // after Deliver, Undo or Return other cards show

    // Dropped on "Delivered" on the board: ask for the amount right away
    useEffect(() => {
        if (startDeliver && r && OPEN.includes(r.status)) {
            setFinalText(r.suggested_amount ? paiseToInput(r.suggested_amount) : '');
            setPaid('');
            setDeliverOpen(true);
        }
    }, [startDeliver, r?.id]); // once per repair, not on every refresh

    if (!r) {
        return (
            <div className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
                <PageHeader title="Repair" subtitle={'\u00a0'} back="/repairs" />
                {isError ? <LoadError onRetry={refetch} text="Couldn't load this repair." />
                    : <CardsLoading cards={[['h-[86px]', <LineBoxes boxes={4} className="h-8 mt-2 w-8 mx-auto rounded-full" />], ['h-[109px] lg:h-[117px]', 1], ['h-[157px] lg:h-[165px]', 3], ['h-[98px] lg:h-[106px]', 1], ['', 3]]} />}
            </div>
        );
    }
    const isRetailer = r.customer_type === 'retailer';
    const { status, estimate, note: savedNote } = { ...r, ...soon };
    // If it could not be saved, what was typed comes back to the box
    const change = (what, giveBack) => {
        setSoon((s) => ({ ...s, ...what }));
        update.mutate(what, { onError: () => { setSoon({}); giveBack?.(); } });
    };
    const saveEstimate = () => {
        const typed = estimateText;
        change({ estimate: toPaise(typed) }, () => setEstimateText(typed));
        setEstimateText(null);
    };
    const saveNote = () => {
        change({ note: note || '' }, () => setNote(note));
        setNote(null);
    };

    const openDeliver = () => {
        setFinalText(r.suggested_amount ? paiseToInput(r.suggested_amount) : '');
        setPaid('');
        setDeliverOpen(true);
    };
    const { finalAmount, paidAmount, error: deliverError } = deliveryCheck({ finalText, paidText: paid, isRetailer });
    const slipPath = `/documents/repair/${id}/slip`;
    const showPassword = async () => {
        try { setPassword((await fetchRepairPassword(id)) || '(empty)'); } catch (e) { toast.error(getErrorMessage(e, 'Could not load the phone password')); }
    };
    const sendAccount = async () => {
        // Right after delivery the server tells us the balances; later we read
        // the retailer's current balance.
        let previous = delivered?.balance_before;
        let outstanding = delivered?.balance_after;
        if (outstanding === undefined || outstanding === null) {
            const party = await fetchParty('retailer', r.retailer_id);
            outstanding = party.balance;
            previous = undefined;
        }
        openWhatsApp(r.customer_phone, accountMessage({
            retailerName: r.retailer_name, title: 'Repair delivered', shop,
            entries: [{ label: `Repair #${r.token} ${r.phone_model}`, amount: r.total }],
            total: r.total, paidNow: r.paid_now, previous, outstanding,
        }));
    };

    return (
        <div ref={box} className="max-w-3xl mx-auto lg:max-w-none space-y-3 lg:space-y-4">
            <PageHeader title={`Token #${r.token}`} subtitle={`${r.phone_model} · ${r.problem}`} back="/repairs"
                actions={<StatusBadge status={status} />} />

            <RepairProgress status={status} />

            {params.get('new') && open && (
                <Card className="border-brand/50 bg-brand-soft">
                    <div className="flex items-center gap-3 mb-3.5">
                        <SavedMark />
                        <div>
                            <p className="text-[15px] font-semibold">Token #{r.token} is saved</p>
                            <p className="text-[13px] text-ink-2">Send it to the customer.</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Button onClick={() => openWhatsApp(r.customer_phone, tokenMessage(r, shop))} disabled={!r.customer_phone}>
                            <MessageCircle aria-hidden="true" /> Send token
                        </Button>
                        <Button variant="outline" onClick={() => sharePdf(slipPath, `slip-${r.token}.pdf`, 'Slip', r.customer_phone)}><Share2 aria-hidden="true" /> Share slip</Button>
                        <Button variant="outline" onClick={() => printPdf(slipPath, `slip-${r.token}.pdf`)}><Printer aria-hidden="true" /> Print slip</Button>
                    </div>
                </Card>
            )}

            <Card title="Customer">
                <div className="text-sm space-y-1">
                    <p className="truncate">
                        {isRetailer && <><Store size={14} className="inline -mt-0.5 text-brand-ink" aria-label="Retailer" /> <span className="font-semibold">{r.retailer_name}</span> · </>}
                        <span className="font-medium">{r.customer_name || 'No name'}</span>
                        {r.customer_phone && <span className="text-muted-foreground"> · {r.customer_phone}</span>}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                        <span>Received {dateTime(r.created_at)}</span>
                        {estimateText === null && (
                            <span className="flex items-center gap-1">· Estimate <span className="text-foreground font-semibold">{estimate ? rupee(estimate) : 'not given'}</span>
                                {open && <button aria-label="Edit estimate" onClick={() => setEstimateText(estimate ? paiseToInput(estimate) : '')} className="p-1.5 -m-1.5 text-brand-ink hover:text-foreground active:opacity-60"><Pencil size={13} /></button>}
                            </span>
                        )}
                        {r.has_password && (
                            <span className="flex items-center gap-1">· Password
                                {password ? <span className="font-mono text-foreground font-semibold">{password}</span> : <button onClick={showPassword} className="p-1.5 -m-1.5 text-brand-ink font-medium flex items-center gap-1 hover:text-foreground active:opacity-60"><Eye size={13} aria-hidden="true" /> Show</button>}
                            </span>
                        )}
                    </p>
                    <Fold open={estimateText !== null}>
                        <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); saveEstimate(); }}>
                            <AmountInput value={estimateText ?? ''} onChange={setEstimateText} autoFocus aria-label="Estimated amount" />
                            <Button type="submit" variant="outline" className="h-10" disabled={Number.isNaN(toPaise(estimateText))}>Save</Button>
                            <Button type="button" variant="ghost" className="h-10" onClick={() => setEstimateText(null)}>Cancel</Button>
                        </form>
                    </Fold>
                </div>
            </Card>

            {open && (
                <Card title="Status">
                    <div className="grid grid-cols-3 gap-2">
                        {['received', 'in_repair', 'ready'].map((s) => (
                            <button key={s} onClick={() => { if (s !== status) change({ status: s }); }} disabled={update.isPending}
                                aria-pressed={status === s}
                                className={cn('pressable h-9 rounded-xl border text-[13px] font-medium inline-flex items-center justify-center gap-1.5',
                                    status === s ? cn(STATUS_STYLE[s], 'border-transparent font-semibold') : 'border-border text-ink-2 hover:bg-muted active:bg-muted')}>
                                <span aria-hidden="true" className={cn('w-1.5 h-1.5 rounded-full transition-colors', status === s ? STATUS_DOT[s] : 'bg-input')} />{STATUS_LABEL[s]}
                            </button>
                        ))}
                    </div>
                    <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); saveNote(); }}>
                        <Input value={note ?? savedNote ?? ''} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. waiting for part)" aria-label="Note" enterKeyHint="done" />
                        <Button type="submit" variant="outline" className="h-10" disabled={note === null || update.isPending}>Save</Button>
                    </form>
                    {/* Only once Ready is really saved */}
                    <Fold open={r.status === 'ready'} className="pt-3">
                        <Button className="w-full h-10" onClick={() => openWhatsApp(r.customer_phone, readyMessage(r, shop))} disabled={!r.customer_phone}>
                            <MessageCircle aria-hidden="true" /> Send ready message
                        </Button>
                    </Fold>
                </Card>
            )}

            <Card title="Parts used" action={open && <Button size="sm" variant="outline" onClick={() => setPicker(true)}><Plus aria-hidden="true" /> Add part</Button>}>
                {r.parts.length === 0 ? <p className="text-sm text-muted-foreground">No parts. {open && 'Add parts from stock if you used any.'}</p> : r.parts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 py-2 border-b border-border last:border-0">
                        <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{p.qty > 1 ? `${p.qty} × ` : ''}{p.label}</p>
                            <p className={`text-xs ${p.price_missing ? 'text-warning' : 'text-muted-foreground'}`}>{p.price_missing ? 'No price in the price list' : rupee(p.price)}</p>
                        </div>
                        {open && <button aria-label="Remove part" onClick={() => removePart.mutate(p.id)} className="pressable w-9 h-9 -mr-2 flex-shrink-0 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-muted active:bg-muted"><Trash2 size={16} /></button>}
                    </div>
                ))}
                {r.parts.length > 0 && (
                    <p className="text-sm pt-2 flex justify-between"><span className="text-muted-foreground">Parts price (price list)</span> <b>{rupee(r.parts_price)}</b></p>
                )}
                {r.status === 'returned' && r.returned_parts?.length > 0 && <p className="text-sm text-muted-foreground">Parts were put back in stock.</p>}
            </Card>

            {!open && (
                <Card title="Final amount">
                    <div className="space-y-1 text-sm">
                        <p className="text-[26px] leading-8 font-bold tabular-nums tracking-[-0.02em]">{rupee(r.total)}</p>
                        {r.paid_now > 0 && <p>Paid {rupee(r.paid_now)} by {r.mode === 'gpay' ? 'GPay' : 'Cash'}</p>}
                        {isRetailer && r.total - r.paid_now > 0 && <p className="text-muted-foreground">{rupee(r.total - r.paid_now)} added to {r.retailer_name}'s account</p>}
                    </div>
                </Card>
            )}

            {open ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button className="h-11 text-[15px]" onClick={openDeliver}>Deliver</Button>
                    <Button loading={returnPhone.isPending} variant="outline" className="h-11" disabled={returnPhone.isPending}
                        onClick={async () => (await askConfirm({ title: 'Return without repair?', message: 'No charge. The parts used go back to stock.', confirmText: 'Return phone' })) && returnPhone.mutate()}>
                        <Undo2 aria-hidden="true" /> Return without repair
                    </Button>
                    <div className="sm:col-span-2"><DocButtons path={slipPath} fileName={`slip-${r.token}.pdf`} title="Slip" phone={r.customer_phone} /></div>
                </div>
            ) : (
                <Card title="Receipt">
                    <div className="space-y-2">
                        <DocButtons path={`/documents/repair/${id}/receipt`} fileName={`receipt-${r.token}.pdf`} title="Receipt" phone={r.customer_phone} />
                        {isRetailer && r.status === 'delivered' && (
                            <Button variant="outline" className="w-full" onClick={sendAccount} disabled={!r.customer_phone}>
                                <MessageCircle aria-hidden="true" /> WhatsApp account message
                            </Button>
                        )}
                        {r.status === 'delivered' && (
                            <Button variant="ghost" className="w-full text-muted-foreground" loading={undoDeliver.isPending} disabled={undoDeliver.isPending}
                                onClick={async () => (await askConfirm({
                                    title: 'Undo this delivery?',
                                    message: 'The amount and any money taken are reversed (the original stays in history). The repair goes back to Ready so you can deliver it again.',
                                    confirmText: 'Undo delivery',
                                })) && undoDeliver.mutate()}>
                                <Undo2 aria-hidden="true" /> Undo delivery
                            </Button>
                        )}
                    </div>
                </Card>
            )}

            <Card title="History">
                {r.history.slice().reverse().map((h, i) => (
                    <p key={i} className="text-sm py-1"><span className="text-muted-foreground tabular-nums">{dateTime(h.at)}</span> · {h.text}</p>
                ))}
            </Card>

            <PartPicker open={picker} onOpenChange={setPicker} inStockOnly priceFor={r.customer_type} onPick={(row) => addPart.mutate(row.id)} title="Part from stock" />

            <Dialog open={deliverOpen} onOpenChange={setDeliverOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader><DialogTitle>Deliver token #{r.token}</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                        <Field label="Final amount" hint={[
                            r.estimate ? `Estimate ${rupee(r.estimate)}` : '',
                            r.parts.length ? `Parts price ${rupee(r.parts_price)}` : '',
                        ].filter(Boolean).join(' · ') || 'Type the amount for this repair.'}>
                            <AmountInput value={finalText} onChange={setFinalText} />
                        </Field>
                        {r.price_missing && <p className="text-[13px] text-warning">Some parts have no price in the price list. Add them in Prices.</p>}
                        {isRetailer ? (
                            <Field label="Paid now" hint="The rest goes to the retailer's account.">
                                <AmountInput value={paid} onChange={setPaid} />
                            </Field>
                        ) : (
                            <p className="text-sm">Customer pays <b className="text-lg">{Number.isNaN(finalAmount) ? '-' : rupee(finalAmount)}</b>
                                <span className="block text-xs text-muted-foreground">For a discount, lower the final amount.</span></p>
                        )}
                        <Fold open={paidAmount > 0}><ModeToggle value={mode} onChange={setMode} /></Fold>
                        <Hint tone="error">{deliverError}</Hint>
                        <Hint tone="warning">{zeroAsked && 'The final amount is ₹0, so nothing is charged for this repair. Tap again if that is right.'}</Hint>
                        <Button loading={deliver.isPending} className="w-full h-10" disabled={deliver.isPending || !!deliverError}
                            onClick={() => (finalAmount === 0 && !zeroAsked ? setZeroAsked(true) : deliver.mutate({ final_amount: finalAmount, paid_now: paidAmount, mode }))}>
                            {zeroAsked ? 'Yes, deliver for ₹0' : 'Confirm delivery'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
