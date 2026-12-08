import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { IndianRupee, MessageCircle, Pencil, Phone, Plus, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, Loading, PageHeader } from '@/shared/components';
import { get, post } from '@/shared/api/client';
import { LEDGER_KIND, MODE_LABEL, rupee, shortDate } from '@/shared/lib/format';
import { useSave, useShop } from '@/shared/api/queries';
import { accountMessage, openWhatsApp } from '@/shared/lib/whatsapp';
import PartyForm from '@/features/parties/PartyForm';
import { askConfirm } from '@/shared/lib/confirm';

export default function PartyLedger({ type }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: shop } = useShop();
    const [editing, setEditing] = useState(false);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const { data, isLoading } = useQuery({ queryKey: [path, id, 'ledger'], queryFn: () => get(`${path}/${id}/ledger`) });
    const cancelPayment = useSave((paymentId) => post(`/payments/${paymentId}/cancel`), { success: 'Payment cancelled' });

    if (isLoading || !data) return <Loading />;
    const { party, lines } = data;
    const isRetailer = type === 'retailer';

    const openLine = (line) => {
        if (line.ref_type === 'sale') navigate(`/sales/${line.ref_id}`);
        else if (line.ref_type === 'purchase') navigate(`/purchases/${line.ref_id}`);
        else if (line.ref_type === 'repair') navigate(`/repairs/${line.ref_id}`);
    };
    const sendStatement = () => {
        const recent = lines.filter((l) => !l.reversal && !l.reversed).slice(0, 5).reverse();
        openWhatsApp(party.mobile, accountMessage({
            retailerName: party.name, title: 'Account statement', shop,
            entries: recent.map((l) => ({ label: `${shortDate(l.date)} ${l.note || LEDGER_KIND[l.kind]}`, amount: l.amount })),
            outstanding: party.balance,
        }));
    };

    return (
        <div className="max-w-3xl space-y-4">
            <PageHeader title={party.name} subtitle={[party.active === false && 'Inactive', party.mobile, party.address].filter(Boolean).join(' · ')} back={path}
                actions={<Button variant="outline" size="icon" aria-label="Edit" onClick={() => setEditing(true)}><Pencil className="w-4 h-4" /></Button>} />

            <Card>
                <p className="text-sm text-muted-foreground">{isRetailer ? (party.balance >= 0 ? 'Owes you' : 'You owe (advance)') : (party.balance >= 0 ? 'You owe' : 'Advance paid')}</p>
                <p className="text-3xl font-extrabold tabular-nums">{rupee(Math.abs(party.balance))}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                    <Button onClick={() => navigate(`${isRetailer ? '/payments/receive' : '/payments/pay-supplier'}?party=${party.id}`)}>
                        <IndianRupee className="w-4 h-4 mr-1" /> {isRetailer ? 'Receive' : 'Pay'}
                    </Button>
                    <Button variant="outline" onClick={() => navigate(`${isRetailer ? '/sales/new' : '/purchases/new'}?party=${party.id}`)}>
                        <Plus className="w-4 h-4 mr-1" /> {isRetailer ? 'New sale' : 'Purchase'}
                    </Button>
                    {isRetailer && <Button variant="outline" onClick={sendStatement} disabled={!party.mobile}><MessageCircle className="w-4 h-4 mr-1" /> WhatsApp</Button>}
                    {party.mobile && <Button variant="outline" asChild><a href={`tel:${party.mobile}`}><Phone className="w-4 h-4 mr-1" /> Call</a></Button>}
                </div>
            </Card>

            <Card title="Ledger">
                {lines.length === 0 ? <p className="text-sm text-muted-foreground">No entries yet.</p> : (
                    <div className="divide-y divide-border">
                        {lines.map((l) => (
                            <div key={l.id} className={`py-3 flex items-start justify-between gap-3 ${l.reversed || l.reversal ? 'opacity-60' : ''}`}>
                                <button className="text-left min-w-0" onClick={() => openLine(l)}>
                                    <p className="font-medium">{LEDGER_KIND[l.kind] || l.kind}{l.mode ? ` · ${MODE_LABEL[l.mode]}` : ''}{l.reversed ? ' (cancelled)' : ''}</p>
                                    <p className="text-xs text-muted-foreground truncate">{shortDate(l.date)}{l.note ? ` · ${l.note}` : ''}</p>
                                </button>
                                <div className="text-right flex-shrink-0">
                                    <p className={`font-bold tabular-nums ${l.amount < 0 ? 'text-green-700' : ''}`}>{l.amount < 0 ? '-' : '+'}{rupee(Math.abs(l.amount))}</p>
                                    <p className="text-xs text-muted-foreground tabular-nums">Bal {rupee(l.balance_after)}</p>
                                    {l.ref_type === 'payment' && l.kind === 'payment' && !l.reversed && (
                                        <button className="text-xs text-destructive font-semibold inline-flex items-center gap-0.5 mt-1"
                                            onClick={async () => (await askConfirm({ title: 'Cancel this payment?', message: 'A reversing entry will be added to the ledger and to Cash/GPay. The original stays in history.', confirmText: 'Cancel payment' })) && cancelPayment.mutate(l.ref_id)}>
                                            <X size={12} /> Cancel
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
            <PartyForm open={editing} onOpenChange={setEditing} type={type} party={party} />
        </div>
    );
}
