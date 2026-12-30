/** The app's router: react-router's own BrowserRouter, plus what happens between
 * two pages.
 *
 * - The old page fades away over the new one. On a phone, something opened from a
 *   page (a repair, a bill, a form) comes in from the right, and the page before
 *   it comes back from the left.
 * - A new page starts at its top; going back returns to the place in the list.
 *
 * No page has to know about it. */
import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router-dom';
import { isMainPage } from '@/shared/native/backNav';
import { EASE, lessMotion, meltInto } from '@/shared/lib/motion';

const page = () => document.querySelector('main');
const places = new Map(); // where each visited page was scrolled to
let change = 0; // counts the page changes: only the newest one may scroll the page

// Safari and Chrome can move the page themselves when the owner swipes back
let browserMoved = false;
window.addEventListener('popstate', (e) => { browserMoved = !!e.hasUAVisualTransition; }, true);

/** 'still' on a computer (what stays, like the list on the left, must not blink),
 * 'fade' between the main pages, 'forward' into something, 'back' out of it. */
function wayOf(from, to, action, steps) {
    if (window.innerWidth >= 1024 || lessMotion()) return 'still';
    if (isMainPage(from) && isMainPage(to)) return 'fade';
    if (action === 'POP') return steps < 0 ? 'back' : 'forward';
    if (action === 'PUSH' || isMainPage(from)) return 'forward';
    return isMainPage(to) ? 'back' : 'fade';
}

/** A list that is still loading gets to its old place once it is long enough. */
function scrollTo(top) {
    const box = page();
    if (!box) return;
    box.scrollTop = top;
    if (!top) return;
    const mine = change;
    const until = performance.now() + 1500;
    let touched = false;
    ['pointerdown', 'wheel', 'keydown'].forEach((type) => window.addEventListener(type, () => { touched = true; }, { once: true, passive: true }));
    const again = () => {
        if (touched || mine !== change || performance.now() > until || Math.abs(box.scrollTop - top) < 2) return;
        box.scrollTop = top;
        requestAnimationFrame(again);
    };
    requestAnimationFrame(again);
}

/** What is there when the page opens needs no entrance of its own. */
function finishEntrances() {
    page()?.getAnimations?.({ subtree: true }).forEach((a) => {
        if (a.animationName === 'rs-fade-in' && !a.effect.target.classList.contains('loading-late')) a.finish();
    });
}

const COMES_FROM = { fade: 'none', forward: 'translateX(32px)', back: 'translateX(-20px)' };

function changePage(way, show) {
    change += 1;
    const open = (opacity) => {
        show();
        finishEntrances();
        if (way === 'still' && !opacity) return;
        page()?.firstElementChild?.animate?.(
            [{ opacity, transform: COMES_FROM[way] || 'none' }, { opacity: 1, transform: 'none' }],
            { duration: way === 'fade' || way === 'still' ? 180 : 240, easing: EASE },
        );
    };
    // Without the picture of the old page the new one starts half there, so nothing blinks
    if (!meltInto(() => open(0), 'page')) open(0.4);
}

const step = () => window.history.state?.idx ?? 0;

export default function PageRouter({ children }) {
    const [history] = useState(() => createBrowserHistory({ window, v5Compat: true }));
    const [at, setAt] = useState({ action: history.action, location: history.location });

    useLayoutEffect(() => {
        let last = history.location;
        let lastStep = step();
        return history.listen(({ action, location }) => {
            const from = last;
            const steps = step() - lastStep;
            last = location;
            lastStep = step();
            const box = page();
            if (box) places.set(from.key, box.scrollTop);
            const next = { action, location };
            // A filter or a tab of the same page: nothing to move
            if (from.pathname === location.pathname) { setAt(next); return; }
            // The login lies over the app and does the moving
            if (document.querySelector('.login')) { change += 1; setAt(next); return; }
            const show = () => {
                flushSync(() => setAt(next));
                scrollTo(action === 'POP' ? places.get(location.key) || 0 : 0);
            };
            // Picked in the menu or a pop-up: the new page is there under it, and only the menu moves
            const covered = !!document.querySelector('[role="dialog"][data-state="open"]');
            if (browserMoved || document.hidden || covered) {
                browserMoved = false;
                change += 1;
                show();
                if (covered) finishEntrances();
                return;
            }
            changePage(wayOf(from.pathname, location.pathname, action, steps), show);
        });
    }, [history]);

    return <Router navigator={history} navigationType={at.action} location={at.location}>{children}</Router>;
}
