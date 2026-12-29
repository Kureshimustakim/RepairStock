import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { get } from '@/shared/api/client';
import { APP_VERSION } from '@/shared/config';

// Build number from the version ("1.0.<build number>", set by the GitHub build)
const BUILD = Number(APP_VERSION.split('.')[2]) || 0;
const LATER_KEY = 'rs-update-later';

/** The newer phone app, when there is one: { version, build, apk, notes }.
 * Only inside the installed app (the website updates by itself). Asked when the
 * app starts and each time it comes back to the screen: a phone keeps the app
 * open for days, so asking only at the start would miss new versions. "Later"
 * hides that version's message for a day. */
export function useAppUpdate() {
    const native = Capacitor.isNativePlatform();
    const { data, isSuccess } = useQuery({
        queryKey: ['/app/latest'],
        queryFn: () => get('/app/latest'),
        enabled: native && BUILD > 0,
        staleTime: 60 * 1000,
        refetchOnWindowFocus: true,
        retry: false,
        meta: { quiet: true }, // no message when this check fails, e.g. without internet
    });
    const [later, setLater] = useState(() => {
        try { return JSON.parse(localStorage.getItem(LATER_KEY)) || {}; } catch { return {}; }
    });
    const update = data?.build > BUILD ? data : null;
    const snoozed = update && later.build === update.build && Date.now() < later.until;
    const remindLater = () => {
        const next = { build: update.build, until: Date.now() + 24 * 3600 * 1000 };
        localStorage.setItem(LATER_KEY, JSON.stringify(next));
        setLater(next);
    };
    // latest: the newer version even when "Later" was tapped (the menu shows it);
    // checked: the check ran (so "Up to date" is true).
    return { update: snoozed ? null : update, latest: update, checked: native && isSuccess, remindLater };
}

// The app's own Android code (AppUpdatePlugin.java): download, then install.
const AppUpdate = registerPlugin('AppUpdate');

/* Where the update is, shared by the banner and the menu:
 * { step: 'idle' | 'downloading' | 'install' | 'allow' | 'error', percent, build } */
let state = { step: 'idle', percent: 0, build: 0 };
const listeners = new Set();
const setState = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

/** The update's progress (see above). */
export function useUpdateProgress() {
    return useSyncExternalStore(subscribe, () => state);
}

/** Opens Android's Install screen for the downloaded file. The first time,
 * Android sends the owner to "Allow from this source" instead; they come back
 * and tap Install again. */
export async function installDownloaded() {
    try {
        const r = await AppUpdate.install();
        setState({ step: r?.needsPermission ? 'allow' : 'install' });
    } catch {
        setState({ step: 'error' });
    }
}

/** Downloads the new APK inside the app (with %), then opens Install.
 * Outside the installed app, or if the download fails, the link opens in the
 * browser as before. */
export async function downloadUpdate(update) {
    if (!Capacitor.isNativePlatform()) { window.open(update.apk, '_blank'); return; }
    if (state.step === 'downloading') return;
    if (state.build === update.build && (state.step === 'install' || state.step === 'allow')) { await installDownloaded(); return; }
    setState({ step: 'downloading', percent: 0, build: update.build });
    const sub = await AppUpdate.addListener('progress', ({ percent }) => setState({ percent }));
    try {
        await AppUpdate.download({ url: update.apk });
    } catch {
        setState({ step: 'error' });
        return;
    } finally {
        sub.remove();
    }
    await installDownloaded();
}

/** Last resort: open the download link in the browser. */
export function openUpdateLink(update) {
    window.open(update.apk, '_blank');
}
