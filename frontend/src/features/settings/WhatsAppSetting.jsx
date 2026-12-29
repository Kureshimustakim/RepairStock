import { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { getWhatsAppPref, setWhatsAppPref } from '@/shared/native/whatsapp';

export function WhatsAppSetting() {
    const [pref, setPref] = useState(getWhatsAppPref());
    const options = [['whatsapp', 'WhatsApp'], ['business', 'WhatsApp Business'], ['', 'Ask every time']];
    return (
        <div className="space-y-2.5">
            <p className="text-xs text-muted-foreground">Which app opens for tokens, receipts and account messages on this device.</p>
            <div role="radiogroup" aria-label="WhatsApp app" className="rounded-xl border border-border divide-y divide-border overflow-hidden">
                {options.map(([value, label]) => (
                    <button key={label} type="button" role="radio" aria-checked={pref === value} onClick={() => { setWhatsAppPref(value); setPref(value); toast.success(`WhatsApp: ${label}`); }}
                        className={cn('w-full h-11 px-3.5 flex items-center justify-between gap-3 text-sm text-left transition-colors',
                            pref === value ? 'bg-brand-soft font-medium' : 'hover:bg-muted active:bg-muted')}>
                        {label} {pref === value && <Check size={18} className="fade-in text-brand-ink flex-shrink-0" aria-hidden="true" />}
                    </button>
                ))}
            </div>
        </div>
    );
}
