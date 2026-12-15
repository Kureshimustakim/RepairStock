import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Capacitor } from '@capacitor/core';
import { get } from '@/shared/api/client';

/** This app's version, set by the GitHub build ("1.0.<build number>"). */
export const APP_VERSION = process.env.REACT_APP_VERSION || 'dev';
const BUILD = Number(APP_VERSION.split('.')[2]) || 0;
const LATER_KEY = 'rs-update-later';

/** The newer phone app, when there is one: { version, build, apk, notes }.
 * Only inside the installed app (the website updates by itself). "Later"
 * hides that version's message for a day. */
export function useAppUpdate() {
    const native = Capacitor.isNativePlatform();
    const { data, isSuccess } = useQuery({
        queryKey: ['/app/latest'],
        queryFn: () => get('/app/latest'),
        enabled: native && BUILD > 0,
        staleTime: 30 * 60 * 1000,
        retry: false,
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

/** Opens the APK download; Android then offers to install it over this app. */
export function downloadUpdate(update) {
    window.open(update.apk, '_blank');
}
