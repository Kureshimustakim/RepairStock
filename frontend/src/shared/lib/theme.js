import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { lessMotion, meltInto } from '@/shared/lib/motion';

/*
 * Light or dark, chosen in Settings and remembered on this device only:
 * 'light' (the default), 'dark' or 'system' (same as the phone or computer).
 * public/index.html puts the class "dark" on the page before the first paint;
 * this file keeps it right afterwards.
 */
const KEY = 'rs_theme';
export const THEMES = ['light', 'dark', 'system'];

// The page colours of index.css, for the parts of the screen the page does not
// draw itself: the browser's address bar and the phone's own top and bottom bars.
const BARS = {
    page: { light: '#F4F5F8', dark: '#0B0E15' },
    login: { light: '#F5F0E5', dark: '#161D2F' },
};
let place = 'page';

const night = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let phoneIsDark = null; // what Android itself says; null until asked (or on the website)

const read = () => {
    try {
        const v = localStorage.getItem(KEY);
        return THEMES.includes(v) ? v : 'light';
    } catch {
        return 'light';
    }
};
const isDark = (choice) => choice === 'dark' || (choice === 'system' && (phoneIsDark ?? !!night?.matches));

let state = { choice: read(), dark: isDark(read()) };
const listeners = new Set();

// Small plugin in the Android app (AppThemePlugin.java); older versions don't have it.
const AppTheme = Capacitor.isNativePlatform() ? registerPlugin('AppTheme') : null;

function paint() {
    const root = document.documentElement;
    if (root.classList.contains('dark') !== state.dark) {
        // Every colour changes in one step, without a hundred small fades
        root.classList.add('theme-switching');
        root.classList.toggle('dark', state.dark);
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    }
    const background = BARS[place][state.dark ? 'dark' : 'light'];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
    AppTheme?.setBars({ background, dark: state.dark }).catch(() => {});
}

/** 'login' while the login is on the screen (its ground has another colour), else 'page'. */
export function setBars(where) {
    if (where === place) return;
    place = where;
    paint();
}

function update(choice = state.choice) {
    const dark = isDark(choice);
    if (choice === state.choice && dark === state.dark) return;
    const melt = dark !== state.dark && !lessMotion();
    state = { choice, dark };
    const change = () => { paint(); listeners.forEach((tell) => tell()); };
    if (!melt || !meltInto(change, 'look')) change();
}

export function setTheme(choice) {
    try { localStorage.setItem(KEY, choice); } catch { /* storage blocked: it holds until the app is closed */ }
    update(choice);
}

/** Once, when the app starts. */
export function setupTheme() {
    paint();
    night?.addEventListener('change', () => update());
    if (!AppTheme) return;
    const ask = () => AppTheme.isNight().then((r) => { phoneIsDark = r.night; update(); }).catch(() => {});
    ask();
    // The phone may have switched to its night mode while the app was away
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
}

const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell); };

/** { choice, dark }: what is chosen in Settings, and whether the screen is dark now. */
export const useTheme = () => useSyncExternalStore(subscribe, () => state);
