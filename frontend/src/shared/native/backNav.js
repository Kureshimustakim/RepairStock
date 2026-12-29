import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { toast } from 'sonner';

/*
 * Back button rules (Android back and the arrow at the top of a page):
 * - A popup (dialog, picker) is open: close it.
 * - Main pages (Repairs, Stock, Retailers, Reports...): go to Home.
 * - Other pages: one step back, or to their parent page if opened directly.
 * - Home: "Press back again to exit".
 * Bottom bar and menu taps replace the page instead of adding to history,
 * so back never walks through every page that was opened.
 */

const MAIN_PAGES = ['/repairs', '/stock', '/retailers', '/suppliers', '/reports', '/money', '/bills', '/prices', '/settings'];

export const isMainPage = (pathname) => pathname === '/' || pathname === '/login' || MAIN_PAGES.includes(pathname);

function parentOf(pathname) {
    if (pathname.startsWith('/repairs/')) return '/repairs';
    if (pathname.startsWith('/retailers/') || pathname.startsWith('/sales/')) return '/retailers';
    if (pathname.startsWith('/suppliers/') || pathname.startsWith('/purchases/')) return '/suppliers';
    return '/';
}

/** parent: where to go when the page was opened directly, not from another one. */
export function goBack(navigate, pathname, parent = parentOf(pathname)) {
    if (pathname === '/') return;
    if (MAIN_PAGES.includes(pathname)) {
        navigate('/', { replace: true });
    } else if ((window.history.state?.idx ?? 0) > 0) {
        navigate(-1);
    } else {
        navigate(parent, { replace: true });
    }
}

function closeOpenPopup() {
    const popup = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
    if (!popup) return false;
    const target = popup.contains(document.activeElement) ? document.activeElement : popup;
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    return true;
}

/** Handles the Android back button for the whole app. */
export function useAndroidBack() {
    const navigate = useNavigate();
    const location = useLocation();
    const pathRef = useRef(location.pathname);
    const lastPress = useRef(0);
    pathRef.current = location.pathname;

    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return undefined;
        const handle = CapApp.addListener('backButton', () => {
            if (closeOpenPopup()) return;
            const path = pathRef.current;
            if (path === '/' || path === '/login') {
                const now = Date.now();
                if (now - lastPress.current < 2000) {
                    CapApp.exitApp();
                } else {
                    lastPress.current = now;
                    toast('Press back again to exit', { duration: 2000 });
                }
                return;
            }
            goBack(navigate, path);
        });
        return () => { handle.then((h) => h.remove()); };
    }, [navigate]);
}
