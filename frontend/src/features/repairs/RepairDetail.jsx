import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, MessageCircle, Pencil, Plus, Printer, Share2, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AmountInput, Card, Field, Loading, ModeToggle, PageHeader } from '@/shared/components';
import { PartPicker } from '@/shared/components/pickers';
import { cn } from '@/shared/lib/utils';
import { del, get, patch, post } from '@/shared/api/client';
import { STATUS_LABEL, STATUS_STYLE, dateTime, paiseToInput, rupee, toPaise } from '@/shared/lib/format';
import { useSave, useShop } from '@/shared/api/queries';
import { accountMessage, openWhatsApp, readyMessage, tokenMessage } from '@/shared/lib/whatsapp';
import { printPdf, sharePdf } from '@/shared/lib/files';
import { askConfirm } from '@/shared/lib/confirm';
import RepairProgress from '@/features/repairs/RepairProgress';

const OPEN = ['received', 'in_repair', 'ready'];

function DocButtons({ path, fileName, title, phone }) {
    return (
        <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => sharePdf(path, fileName, title, phone)}><Share2 className="w-4 h-4 mr-1" /> Share {title.toLowerCase()}</Button>
            <Button variant="outline" onClick={() => printPdf(path, fileName)}><Printer className="w-4 h-4 mr-1" /> Print</Button>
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
    const { data: r, isLoading } = useQuery({ queryKey: ['/repairs', id], queryFn: () => get(`/repairs/${id}`) });
    const [picker, setPicker] = useState(false);
    const [note, setNote] = useState(null);
    const [estimateText, setEstimateText] = useState(null);
    const [deliverOpen, setDeliverOpen] = useState(false);
    const [finalText, setFinalText] = useState('');
    const [paid, setPaid] = useState('');
    const [mode, setMode] = useState('cash');
    const [password, setPassword] = useState(null);
    const [delivered, setDelivered] = useState(null);

    const update = useSave((body) => patch(`/repairs/${id}`, body), { success: 'Saved' });
    const addPart = useSave((stockId) => post(`/repairs/${id}/parts`, { stock_id: stockId, qty: 1 }), { success: 'Part added from stock' });
    const removePart = useSave((partId) => del(`/repairs/${id}/parts/${partId}`), { success: 'Part put back in stock' });
    const deliver = useSave(() => post(`/repairs/${id}/deliver`, {
        final_amount: toPaise(finalText), paid_now: r.customer_type === 'retailer' ? toPaise(paid) : toPaise(finalText), mode,
    }), {
        success: 'Delivered', onDone: (res) => { setDeliverOpen(false); setDelivered(res); },
    });
    const returnPhone = useSave(() => post(`/repairs/${id}/return`), { success: 'Returned without repair. Parts went back to stock.' });

    // Dropped on "Delivered" on the board: ask for the amount right away
    useEffect(() => {
        if (startDeliver && r && OPEN.includes(r.status)) {
            setFinalText(r.suggested_amount ? paiseToInput(r.suggested_amount) : '');
            setPaid('');
            setDeliverOpen(true);
        }
    }, [startDeliver, r?.id]); // once per repair, not on every refresh

    if (isLoading || !r) return <Loading />;
    const open = OPEN.includes(r.status);
    const isRetailer = r.customer_type === 'retailer';

    const openDeliver = () => {
        setFinalText(r.suggested_amount ? paiseToInput(r.suggested_amount) : '');
        setPaid('');
        setDeliverOpen(true);
    };
    const finalAmount = toPaise(finalText);
    const paidAmount = isRetailer ? toPaise(paid) : finalAmount;
    const deliverError = Number.isNaN(finalAmount) ? 'Enter a valid final amount'
        : Number.isNaN(paidAmount) ? 'Enter a valid amount'
            : paidAmount > finalAmount ? 'Paid now is more than the final amount' : '';
    const slipPath = `/documents/repair/${id}/slip`;
    const showPassword = async () => {
        try { setPassword((await get(`/repairs/${id}/password`)).password || '(empty)'); } catch { toast.error('Could not load'); }
    };
    const sendAccount = async () => {
        // Right after delivery the server tells us the balances; later we read
        // the retailer's current balance.
        let previous = delivered?.balance_before;
        let outstanding = delivered?.balance_after;
        if (outstanding === undefined || outstanding === null) {
            const party = await get(`/retailers/${r.retailer_id}`);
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
        <div className="max-w-3xl space-y-4">
            <PageHeader title={`Token #${r.token}`} subtitle={`${r.phone_model} · ${r.problem}`} back="/repairs"
                actions={<span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLE[r.status]}`}>{r.status_label}</span>} />

            <RepairProgress status={r.status} />

            {params.get('new') && open && (
                <Card className="border-primary/40 bg-primary/5">
                    <p className="font-semibold mb-3">Token #{r.token} is ready. Send it to the customer:</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                        <Button onClick={() => openWhatsApp(r.customer_phone, tokenMessage(r, shop))} disabled={!r.customer_phone}>
                            <MessageCircle className="w-4 h-4 mr-1" /> Send token
                        </Button>
                        <Button variant="outline" onClick={() => sharePdf(slipPath, `slip-${r.token}.pdf`, 'Slip', r.customer_phone)}><Share2 className="w-4 h-4 mr-1" /> Share slip</Button>
                        <Button variant="outline" onClick={() => printPdf(slipPath, `slip-${r.token}.pdf`)}><Printer className="w-4 h-4 mr-1" /> Print slip</Button>
                    </div>
                </Card>
            )}

            <Card title="Customer">
                <div className="grid sm:grid-cols-2 gap-2 text-sm">
                    {isRetailer && <p><span className="text-muted-foreground">Retailer:</span> <b>{r.retailer_name}</b></p>}
                    <p><span className="text-muted-foreground">Name:</span> {r.customer_name || '-'}</p>
                    <p><span className="text-muted-foreground">Phone:</span> {r.customer_phone || '-'}</p>
                    <p><span className="text-muted-foreground">Received:</span> {dateTime(r.created_at)}</p>
                    {estimateText === null ? (
                        <p className="flex items-center gap-2">
                            <span className="text-muted-foreground">Estimate:</span> {r.estimate ? <b>{rupee(r.estimate)}</b> : 'Not given'}
                            {open && <button aria-label="Edit estimate" onClick={() => setEstimateText(r.estimate ? paiseToInput(r.estimate) : '')} className="p-1 text-primary"><Pencil size={14} /></button>}
                        </p>
                    ) : (
                        <div className="flex gap-2 sm:col-span-2">
                            <AmountInput value={estimateText} onChange={setEstimateText} />
                            <Button variant="outline" className="h-11" disabled={Number.isNaN(toPaise(estimateText))}
                                onClick={() => { update.mutate({ estimate: toPaise(estimateText) }); setEstimateText(null); }}>Save</Button>
                            <Button variant="ghost" className="h-11" onClick={() => setEstimateText(null)}>Cancel</Button>
                        </div>
                    )}
                    {r.has_password && (
                        <p className="flex items-center gap-2"><span className="text-muted-foreground">Password:</span>
                            {password ? <b className="font-mono">{password}</b> : <button onClick={showPassword} className="text-primary font-semibold flex items-center gap-1"><Eye size={14} /> Show</button>}
                        </p>
                    )}
                </div>
            </Card>

            {open && (
                <Card title="Status">
                    <div className="grid grid-cols-3 gap-2">
                        {['received', 'in_repair', 'ready'].map((s) => (
                            <button key={s} onClick={() => update.mutate({ status: s })} disabled={update.isPending}
                                className={cn('h-11 rounded-xl border text-sm font-semibold', r.status === s ? STATUS_STYLE[s] + ' border-transparent' : 'border-border hover:bg-muted')}>
                                {STATUS_LABEL[s]}
                            </button>
                        ))}
                    </div>
                    <div className="flex gap-2 mt-3">
                        <Input value={note ?? r.note ?? ''} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. waiting for part)" className="h-11" />
                        <Button variant="outline" className="h-11" disabled={note === null} onClick={() => { update.mutate({ note: note || '' }); setNote(null); }}>Save</Button>
                    </div>
                    {r.status === 'ready' && (
                        <Button className="w-full mt-3" onClick={() => openWhatsApp(r.customer_phone, readyMessage(r, shop))} disabled={!r.customer_phone}>
                            <MessageCircle className="w-4 h-4 mr-1" /> Send ready message
                        </Button>
                    )}
                </Card>
            )}

            <Card title="Parts used" action={open && <Button size="sm" variant="outline" onClick={() => setPicker(true)}><Plus className="w-4 h-4 mr-1" /> Add part</Button>}>
                {r.parts.length === 0 ? <p className="text-sm text-muted-foreground">No parts. {open && 'Add parts from stock if you used any.'}</p> : r.parts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 py-2 border-b border-border last:border-0">
                        <div className="min-w-0">
                            <p className="font-medium truncate">{p.qty > 1 ? `${p.qty} × ` : ''}{p.label}</p>
                            <p className={`text-xs ${p.price_missing ? 'text-amber-700' : 'text-muted-foreground'}`}>{p.price_missing ? 'No price in the price list' : rupee(p.price)}</p>
                        </div>
                        {open && <button aria-label="Remove part" onClick={() => removePart.mutate(p.id)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 size={16} /></button>}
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
                        <p className="text-2xl font-extrabold">{rupee(r.total)}</p>
                        {r.paid_now > 0 && <p>Paid {rupee(r.paid_now)} by {r.mode === 'gpay' ? 'GPay' : 'Cash'}</p>}
                        {isRetailer && r.total - r.paid_now > 0 && <p className="text-muted-foreground">{rupee(r.total - r.paid_now)} added to {r.retailer_name}'s account</p>}
                    </div>
                </Card>
            )}

            {open ? (
                <div className="grid gap-2 sm:grid-cols-2">
                    <Button className="h-12 text-base" onClick={openDeliver}>Deliver</Button>
                    <Button loading={returnPhone.isPending} variant="outline" className="h-12" disabled={returnPhone.isPending}
                        onClick={async () => (await askConfirm({ title: 'Return without repair?', message: 'No charge. The parts used go back to stock.', confirmText: 'Return phone' })) && returnPhone.mutate()}>
                        <Undo2 className="w-4 h-4 mr-1" /> Return without repair
                    </Button>
                    <div className="sm:col-span-2"><DocButtons path={slipPath} fileName={`slip-${r.token}.pdf`} title="Slip" phone={r.customer_phone} /></div>
                </div>
            ) : (
                <Card title="Receipt">
                    <div className="space-y-2">
                        <DocButtons path={`/documents/repair/${id}/receipt`} fileName={`receipt-${r.token}.pdf`} title="Receipt" phone={r.customer_phone} />
                        {isRetailer && r.status === 'delivered' && (
                            <Button variant="outline" className="w-full" onClick={sendAccount} disabled={!r.customer_phone}>
                                <MessageCircle className="w-4 h-4 mr-1" /> WhatsApp account message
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
                        {r.price_missing && <p className="text-xs text-amber-700">Some parts have no price in the price list. Add them in Prices.</p>}
                        {isRetailer ? (
                            <Field label="Paid now" hint="The rest goes to the retailer's account.">
                                <AmountInput value={paid} onChange={setPaid} />
                            </Field>
                        ) : (
                            <p className="text-sm">Customer pays <b className="text-lg">{Number.isNaN(finalAmount) ? '-' : rupee(finalAmount)}</b>
                                <span className="block text-xs text-muted-foreground">For a discount, lower the final amount.</span></p>
                        )}
                        {paidAmount > 0 && <ModeToggle value={mode} onChange={setMode} />}
                        {deliverError && <p className="text-xs text-red-700">{deliverError}</p>}
                        <Button loading={deliver.isPending} className="w-full h-11" disabled={deliver.isPending || !!deliverError} onClick={() => deliver.mutate()}>Confirm delivery</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
