import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ReceiptIndianRupee, Truck, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, Chip, Empty, Loading, PageHeader } from '../../components/common';
import { get, post } from '../../lib/api';
import { MODE_LABEL, monthStartISO, rupee, shortDate, todayISO } from '../../lib/format';
import { useSave } from '../../lib/queries';

const PURPOSE = {
    repair: 'Repair', sale: 'Parts bill', retailer_payment: 'Retailer payment', purchase: 'Purchase',
    supplier_payment: 'Supplier payment', expense: 'Expense', opening: 'Opening balance', reversal: 'Cancelled',
};

export default function Money() {
    const navigate = useNavigate();
    const [from, setFrom] = useState(monthStartISO());
    const [to, setTo] = useState(todayISO());
    const [mode, setMode] = useState('');
    const { data: summary, isLoading } = useQuery({ queryKey: ['/payments/summary', from, to], queryFn: () => get('/payments/summary', { date_from: from, date_to: to }) });
    const { data: payments = [] } = useQuery({
        queryKey: ['/payments', from, to, mode],
        queryFn: () => get('/payments', { date_from: from, date_to: to, mode, limit: 300 }),
    });
    const cancel = useSave((id) => post(`/payments/${id}/cancel`), { success: 'Cancelled with a reversing entry' });

    return (
        <div className="space-y-4">
            <PageHeader title="Cash and GPay" actions={<>
                <Button variant="outline" onClick={() => navigate('/payments/pay-supplier')}><Truck className="w-4 h-4 mr-1" /> Pay supplier</Button>
                <Button onClick={() => navigate('/expenses/new')}><ReceiptIndianRupee className="w-4 h-4 mr-1" /> Expense</Button>
            </>} />
            <div className="flex gap-2 items-end">
                <label className="flex-1 text-xs text-muted-foreground">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 mt-1" /></label>
                <label className="flex-1 text-xs text-muted-foreground">To<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 mt-1" /></label>
            </div>
            {isLoading || !summary ? <Loading /> : (
                <div className="grid gap-3 sm:grid-cols-2">
                    {['cash', 'gpay'].map((m) => {
                        const s = summary.modes[m];
                        return (
                            <Card key={m} title={MODE_LABEL[m]}>
                                <div className="grid grid-cols-2 gap-y-1 text-sm">
                                    <span className="text-muted-foreground">Opening</span><span className="text-right tabular-nums">{rupee(s.opening)}</span>
                                    <span className="text-muted-foreground">Money in</span><span className="text-right tabular-nums text-green-600">+{rupee(s.in)}</span>
                                    <span className="text-muted-foreground">Money out</span><span className="text-right tabular-nums text-red-600">-{rupee(s.out)}</span>
                                    <span className="font-bold pt-1 border-t border-border">Balance</span><span className="text-right font-extrabold tabular-nums pt-1 border-t border-border">{rupee(s.balance)}</span>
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
                            <thead><tr className="text-muted-foreground text-xs"><th className="text-left font-medium py-1">Date</th><th className="text-right font-medium">Cash in</th><th className="text-right font-medium">Cash out</th><th className="text-right font-medium">GPay in</th><th className="text-right font-medium">GPay out</th></tr></thead>
                            <tbody>
                                {summary.days.map((d) => (
                                    <tr key={d.date} className="border-t border-border tabular-nums">
                                        <td className="py-1.5">{shortDate(d.date)}</td>
                                        <td className="text-right text-green-600">{rupee(d.cash.in)}</td><td className="text-right text-red-600">{rupee(d.cash.out)}</td>
                                        <td className="text-right text-green-600">{rupee(d.gpay.in)}</td><td className="text-right text-red-600">{rupee(d.gpay.out)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
            <Card title="Entries" action={<div className="flex gap-1.5"><Chip active={!mode} onClick={() => setMode('')}>All</Chip><Chip active={mode === 'cash'} onClick={() => setMode('cash')}>Cash</Chip><Chip active={mode === 'gpay'} onClick={() => setMode('gpay')}>GPay</Chip></div>}>
                {payments.length === 0 ? <Empty text="No entries in these dates." /> : (
                    <div className="divide-y divide-border">
                        {payments.map((p) => (
                            <div key={p.id} className={`py-2.5 flex justify-between gap-3 ${p.reversed || p.reversal_of ? 'opacity-60' : ''}`}>
                                <div className="min-w-0">
                                    <p className="font-medium truncate">{p.category || PURPOSE[p.purpose] || p.purpose}{p.party_name ? ` · ${p.party_name}` : ''}{p.reversed ? ' (cancelled)' : ''}</p>
                                    <p className="text-xs text-muted-foreground truncate">{shortDate(p.date)} · {MODE_LABEL[p.mode]}{p.note ? ` · ${p.note}` : ''}</p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                    <p className={`font-bold tabular-nums ${p.direction === 'in' ? 'text-green-600' : 'text-red-600'}`}>{p.direction === 'in' ? '+' : '-'}{rupee(p.amount)}</p>
                                    {p.ref_type === 'payment' && !p.reversed && !p.reversal_of && (
                                        <button className="text-xs text-destructive font-semibold inline-flex items-center gap-0.5"
                                            onClick={() => window.confirm('Cancel this entry? A reversing entry will be added.') && cancel.mutate(p.id)}><X size={12} /> Cancel</button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
}
