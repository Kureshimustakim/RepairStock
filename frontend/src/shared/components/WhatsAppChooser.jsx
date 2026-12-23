import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Checkbox } from '@/shared/ui/checkbox';
import { registerWhatsAppChooser } from '@/shared/native/whatsapp';

/** Asks "Send using WhatsApp or WhatsApp Business?" with "Remember on this device". */
export default function WhatsAppChooser() {
    const [open, setOpen] = useState(false);
    const [remember, setRemember] = useState(true);
    const resolver = useRef(null);

    useEffect(() => registerWhatsAppChooser(() => new Promise((resolve) => {
        resolver.current = resolve;
        setRemember(true);
        setOpen(true);
    })), []);

    const finish = (answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setOpen(false);
    };

    const choice = (app, label, sub) => (
        <button type="button" onClick={() => finish({ app, remember })}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-muted text-left">
            <span className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center flex-shrink-0">
                <MessageCircle size={20} />
            </span>
            <span><span className="block font-medium">{label}</span><span className="text-xs text-muted-foreground">{sub}</span></span>
        </button>
    );

    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) finish(null); }}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader><DialogTitle>Send using</DialogTitle></DialogHeader>
                <div className="space-y-2">
                    {choice('whatsapp', 'WhatsApp', 'Normal WhatsApp')}
                    {choice('business', 'WhatsApp Business', 'Business account')}
                    <label className="flex items-center gap-2 pt-2 text-sm">
                        <Checkbox checked={remember} onCheckedChange={(v) => setRemember(!!v)} />
                        Remember on this device
                    </label>
                    <p className="text-xs text-muted-foreground">You can change this later in Settings.</p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
