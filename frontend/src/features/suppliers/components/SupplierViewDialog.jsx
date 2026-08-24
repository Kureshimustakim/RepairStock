import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosInstance } from '../../../App';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Mail, MapPin, Pencil, Trash2, MessageCircle, BookOpen, Clock, Share2, ChevronDown, ChevronUp, Loader2, X } from 'lucide-react';
import { shareBinaryFile } from '../../../utils/shareFile';

const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SupplierViewDialog({ open, onOpenChange, supplier, onEdit, onDelete, onChat }) {
    const [showAll, setShowAll] = useState(false);
    const [sharing, setSharing] = useState(false);

    const { data: ledger, isError, error, isLoading } = useQuery({
        queryKey: ['party-ledger', 'supplier', supplier?.id],
        queryFn: async () => (await axiosInstance.get(`/reports/ledger/supplier/${supplier.id}`)).data,
        enabled: open && !!supplier,
        retry: false,
    });

    const handleShare = async () => {
        if (!supplier) return;
        setSharing(true);
        try {
            const res = await axiosInstance.get(`/reports/ledger/supplier/${supplier.id}/pdf`, { responseType: 'arraybuffer' });
            await shareBinaryFile(res.data, `ledger_${supplier.name.replace(/\s+/g, '_')}.pdf`, {
                title: `Ledger — ${supplier.name}`,
                dialogTitle: 'Share Ledger',
            });
        } catch (err) {
            // User cancelling the native share sheet also lands here -- ignore.
        } finally {
            setSharing(false);
        }
    };

    if (!supplier) return null;

    const allEntries = ledger ? [...ledger.entries].reverse() : [];
    const visibleEntries = showAll ? allEntries : allEntries.slice(0, 5);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px]" hideClose>
                <DialogHeader>
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="h-12 w-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-xl shrink-0">
                                {supplier.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                                <DialogTitle className="truncate">{supplier.name}</DialogTitle>
                                <p className="text-sm text-muted-foreground truncate">{supplier.phone}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit} aria-label="Edit" title="Edit">
                                <Pencil className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50" onClick={onDelete} aria-label="Delete" title="Delete">
                                <Trash2 className="w-4 h-4" />
                            </Button>
                            <DialogClose asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Close">
                                    <X className="w-4 h-4" />
                                </Button>
                            </DialogClose>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4 min-w-0">
                    {(supplier.email || supplier.address) && (
                        <div className="grid gap-2 text-sm">
                            {supplier.email && (
                                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                    <Mail className="w-4 h-4 shrink-0" /> <span className="truncate">{supplier.email}</span>
                                </div>
                            )}
                            {supplier.address && (
                                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                    <MapPin className="w-4 h-4 shrink-0" /> <span className="truncate">{supplier.address}</span>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="pt-3 border-t flex items-center justify-between text-sm">
                        <div>
                            <span className="text-muted-foreground">Total Supplied: </span>
                            <span className="font-bold text-foreground">{fmt(supplier.total_supplied)}</span>
                        </div>
                        <div>
                            <span className="text-muted-foreground">Due: </span>
                            <span className={supplier.outstanding_balance > 0 ? 'font-bold text-red-600' : 'font-bold text-green-600'}>
                                {fmt(supplier.outstanding_balance)}
                            </span>
                        </div>
                    </div>

                    <div className="pt-3 border-t space-y-2 min-w-0">
                        <div className="flex items-center justify-between">
                            <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                                <Clock className="w-4 h-4 text-primary" /> Transaction History
                            </h4>
                            <div className="flex items-center gap-0.5">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowAll((v) => !v)} aria-label="View all transactions" title="View all">
                                    <BookOpen className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={onChat} aria-label="Chat on WhatsApp" title="Chat">
                                    <MessageCircle className="w-4 h-4" />
                                </Button>
                                {allEntries.length > 0 && (
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleShare} disabled={sharing} aria-label="Share ledger" title="Share">
                                        {sharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                                    </Button>
                                )}
                            </div>
                        </div>

                        {isLoading ? (
                            <p className="text-xs text-muted-foreground py-3 text-center">Loading...</p>
                        ) : isError ? (
                            <p className="text-xs text-muted-foreground py-3 text-center">
                                {error?.response?.status === 403
                                    ? "You don't have permission to view transaction history."
                                    : 'Failed to load transaction history.'}
                            </p>
                        ) : allEntries.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-3 text-center">No transactions yet.</p>
                        ) : (
                            <div className="rounded-lg border overflow-x-auto max-h-[40vh] overflow-y-auto">
                                <table className="w-full text-xs">
                                    <thead className="sticky top-0 bg-muted/90 backdrop-blur-sm">
                                        <tr className="text-muted-foreground">
                                            <th className="text-left font-semibold px-2 py-1.5 whitespace-nowrap">Date</th>
                                            <th className="text-left font-semibold px-2 py-1.5">Description</th>
                                            <th className="text-right font-semibold px-2 py-1.5 whitespace-nowrap">You Gave (₹)</th>
                                            <th className="text-right font-semibold px-2 py-1.5 whitespace-nowrap">You Got (₹)</th>
                                            <th className="text-right font-semibold px-2 py-1.5 whitespace-nowrap">Balance (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleEntries.map((e, i) => (
                                            <tr key={i} className="border-t">
                                                <td className="px-2 py-1.5 text-muted-foreground whitespace-nowrap">
                                                    {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                                                </td>
                                                <td className="px-2 py-1.5 truncate max-w-[100px]">{e.description}</td>
                                                <td className="px-2 py-1.5 text-right text-red-600 font-medium whitespace-nowrap">
                                                    {e.debit > 0 ? fmt(e.debit) : '—'}
                                                </td>
                                                <td className="px-2 py-1.5 text-right text-green-600 font-medium whitespace-nowrap">
                                                    {e.credit > 0 ? fmt(e.credit) : '—'}
                                                </td>
                                                <td className="px-2 py-1.5 text-right whitespace-nowrap">{fmt(e.balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {allEntries.length > 5 && (
                            <button
                                type="button"
                                onClick={() => setShowAll((v) => !v)}
                                className="w-full text-center text-sm font-semibold text-primary py-1 flex items-center justify-center gap-1 hover:underline"
                            >
                                {showAll ? <>Show less <ChevronUp className="w-3.5 h-3.5" /></> : <>View all transactions <ChevronDown className="w-3.5 h-3.5" /></>}
                            </button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
