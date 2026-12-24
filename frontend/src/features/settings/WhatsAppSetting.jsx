import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { getWhatsAppPref, setWhatsAppPref } from '@/shared/native/whatsapp';

export function WhatsAppSetting() {
    const [pref, setPref] = useState(getWhatsAppPref());
    const options = [['whatsapp', 'WhatsApp'], ['business', 'WhatsApp Business'], ['', 'Ask every time']];
    return (
        <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Which app opens for tokens, receipts and account messages on this device.</p>
            {options.map(([value, label]) => (
                <button key={label} type="button" onClick={() => { setWhatsAppPref(value); setPref(value); toast.success(`WhatsApp: ${label}`); }}
                    className={cn('w-full h-10 px-3 rounded-xl border text-sm font-medium text-left', pref === value ? 'border-transparent bg-secondary text-foreground' : 'border-border hover:bg-muted')}>
                    {label}
                </button>
            ))}
        </div>
    );
}
