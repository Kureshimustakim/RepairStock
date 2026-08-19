import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Mail, MapPin, Edit, Trash, MessageCircle, BookOpen } from 'lucide-react';

export default function SupplierViewDialog({ open, onOpenChange, supplier, onEdit, onDelete, onChat, onLedger }) {
    if (!supplier) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[420px]">
                <DialogHeader>
                    <div className="flex items-center gap-3 pr-6">
                        <div className="h-12 w-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-xl shrink-0">
                            {supplier.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                            <DialogTitle className="truncate">{supplier.name}</DialogTitle>
                            <p className="text-sm text-muted-foreground">{supplier.phone}</p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4">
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
                            <span className="font-bold text-foreground">
                                ₹{(supplier.total_supplied || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div>
                            <span className="text-muted-foreground">Due: </span>
                            <span className={supplier.outstanding_balance > 0 ? "font-bold text-red-600" : "font-bold text-green-600"}>
                                ₹{(supplier.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button size="sm" variant="outline" onClick={onLedger}>
                            <BookOpen className="w-4 h-4 mr-1" /> Ledger
                        </Button>
                        <Button size="sm" variant="outline" onClick={onEdit}>
                            <Edit className="w-4 h-4 mr-1" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" className="text-green-600 hover:text-green-700 hover:bg-green-50" onClick={onChat}>
                            <MessageCircle className="w-4 h-4 mr-1" /> Chat
                        </Button>
                        <Button size="icon" variant="destructive" className="h-8 w-8 ml-auto" onClick={onDelete}>
                            <Trash className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
