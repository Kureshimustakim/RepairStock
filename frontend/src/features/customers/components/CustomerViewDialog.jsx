import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Mail, MapPin, Edit, Trash, MessageCircle, BookOpen, Shield } from 'lucide-react';

export default function CustomerViewDialog({ open, onOpenChange, customer, onEdit, onDelete, onChat, onLedger, onGiveAccess }) {
    if (!customer) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[420px]">
                <DialogHeader>
                    <div className="flex items-center gap-3 pr-6">
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl shrink-0">
                            {customer.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <DialogTitle className="truncate">{customer.name}</DialogTitle>
                                {customer.customer_type === 'retailer' && (
                                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-100 text-blue-700 rounded-full shrink-0">Retailer</span>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground">{customer.phone}</p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4">
                    {(customer.email || customer.address) && (
                        <div className="grid gap-2 text-sm">
                            {customer.email && (
                                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                    <Mail className="w-4 h-4 shrink-0" /> <span className="truncate">{customer.email}</span>
                                </div>
                            )}
                            {customer.address && (
                                <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                    <MapPin className="w-4 h-4 shrink-0" /> <span className="truncate">{customer.address}</span>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="pt-3 border-t flex items-center justify-between text-sm">
                        <div>
                            <span className="text-muted-foreground">Total Purchases: </span>
                            <span className="font-bold text-foreground">
                                ₹{(customer.total_purchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div>
                            <span className="text-muted-foreground">Balance: </span>
                            <span className={customer.outstanding_balance > 0 ? "font-bold text-red-600" : "font-bold text-green-600"}>
                                ₹{(customer.outstanding_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                        {customer.customer_type === 'retailer' && !customer.portal_user_id && (
                            <Button size="sm" variant="outline" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={onGiveAccess}>
                                <Shield className="w-4 h-4 mr-1" /> Give Access
                            </Button>
                        )}
                        {customer.portal_user_id && (
                            <span className="text-[10px] font-semibold text-green-600 bg-green-50 px-2 py-1 rounded-full">Portal Active ✓</span>
                        )}
                        <Button size="icon" variant="destructive" className="h-8 w-8 ml-auto" onClick={onDelete}>
                            <Trash className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
