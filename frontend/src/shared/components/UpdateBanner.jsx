import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { downloadUpdate, useAppUpdate } from '@/shared/lib/appUpdate';

/** "New version ready" card at the top of the phone app. After Update, it
 * explains the two taps left (open the download, Install). */
export function UpdateBanner() {
    const { update, remindLater } = useAppUpdate();
    const [started, setStarted] = useState(false);
    if (!update) return null;
    return (
        <div role="status" className="fade-in mb-3 rounded-2xl dock-gradient text-white p-3 flex items-start gap-3 lg:hidden">
            <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0"><Download size={18} /></span>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">New version {update.version} is ready</p>
                <p className="text-xs text-white/70 mt-0.5">
                    {started
                        ? 'When the download finishes, tap it and choose Install. Your data stays.'
                        : update.notes || 'Tap Update to get the latest app.'}
                </p>
                <div className="flex gap-2 mt-2">
                    <button onClick={() => { downloadUpdate(update); setStarted(true); }}
                        className="pressable h-8 px-4 rounded-full bg-white text-[#111111] text-xs font-semibold">{started ? 'Download again' : 'Update'}</button>
                    {!started && <button onClick={remindLater} className="pressable h-8 px-3 rounded-full text-xs font-medium text-white/80">Later</button>}
                </div>
            </div>
            <button aria-label="Hide" onClick={remindLater} className="p-1 -m-1 text-white/60"><X size={16} /></button>
        </div>
    );
}
