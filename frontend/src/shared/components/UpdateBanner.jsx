import { Download, X } from 'lucide-react';
import { Bar } from '@/shared/components/charts';
import { Fold } from '@/shared/components/Fold';
import { downloadUpdate, installDownloaded, openUpdateLink, useAppUpdate, useUpdateProgress } from '@/shared/native/appUpdate';

const TEXT = {
    downloading: 'Downloading…',
    install: 'Tap Install on the next screen. Your data stays.',
    allow: 'Turn on "Allow from this source" for RepairStock, come back and tap Install.',
    error: 'Could not download. Check the internet and try again.',
};

/** "New version ready" card at the top of the phone app. It opens softly, because it
 * comes a moment after the page. */
export function UpdateBanner() {
    const { update, remindLater } = useAppUpdate();
    return <Fold open={!!update}>{update && <UpdateCard update={update} remindLater={remindLater} />}</Fold>;
}

/** Update downloads the new app inside RepairStock (with %), then Android's Install
 * screen opens. */
function UpdateCard({ update, remindLater }) {
    const progress = useUpdateProgress();
    const step = progress.build === update.build ? progress.step : 'idle';
    const btn = 'pressable h-8 px-4 rounded-full bg-brand text-brand-foreground text-xs font-semibold';
    return (
        <div role="status" className="mb-4 rounded-2xl surface-hero p-3 flex items-start gap-3 lg:hidden">
            <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0"><Download size={18} /></span>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">New version {update.version} is ready</p>
                <p className="text-xs text-white/70 mt-0.5">
                    {step === 'idle' ? update.notes || 'Tap Update to get the latest app.' : TEXT[step]}
                    {step === 'downloading' && <span className="tabular-nums"> {progress.percent}%</span>}
                </p>
                {step === 'downloading' ? (
                    <div className="mt-2.5"><Bar value={progress.percent} total={100} /></div>
                ) : (
                    <div className="flex gap-2 mt-2">
                        {step === 'idle' && <button onClick={() => downloadUpdate(update)} className={btn}>Update</button>}
                        {(step === 'install' || step === 'allow') && <button onClick={installDownloaded} className={btn}>Install</button>}
                        {step === 'error' && <button onClick={() => downloadUpdate(update)} className={btn}>Try again</button>}
                        {step === 'error' && <button onClick={() => openUpdateLink(update)} className="pressable h-8 px-3 rounded-full text-xs font-medium text-white/80">Open in browser</button>}
                        {step === 'idle' && <button onClick={remindLater} className="pressable h-8 px-3 rounded-full text-xs font-medium text-white/80">Later</button>}
                    </div>
                )}
            </div>
            {step !== 'downloading' && <button aria-label="Hide" onClick={remindLater} className="p-1 -m-1 text-white/70"><X size={16} /></button>}
        </div>
    );
}
