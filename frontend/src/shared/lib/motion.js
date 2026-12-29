/* When things may move, and the few movements that need code. How they look is
 * in index.css. */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** The phone's or computer's own "reduce motion" setting. */
export const lessMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'; // --ease-out-soft in index.css

// Numbers count up, and bars and rings draw in, only while the app is opening:
// from the start until a few seconds after the first screen. The free server can
// take a minute to wake up, so the time runs from the screen, not from the start.
let until = Infinity;
export function firstScreenShown() {
    if (until === Infinity) until = performance.now() + 4000;
}
export const appOpening = () => !lessMotion() && performance.now() < until;

let melts = 0;
/** Changes the whole screen while a picture of the old one fades away on top of it
 * (View Transitions; how fast is in index.css, under the name given here).
 * Only the old screen is a picture. The new one is there from the first moment, so
 * a tap or a swipe right after the change is never lost. Gives false when the
 * browser can't do it: nothing has changed then. */
export function meltInto(change, name) {
    if (!document.startViewTransition || document.hidden) return false;
    const { style } = document.documentElement;
    melts += 1;
    const mine = melts;
    style.viewTransitionName = name;
    const melting = document.startViewTransition(() => {
        if (mine === melts) style.viewTransitionName = '';
        change();
    });
    melting.ready.catch(() => {}); // skipped, e.g. the next page was tapped already
    melting.finished.catch(() => {});
    return true;
}

/** Keeps something on the screen until it has moved away.
 * Render it while `here` is true and give it `ref`: it has the attribute
 * data-open while it is open, and its CSS transition does the moving both ways.
 * Something that is open from the start is just there. `ms`: how long it leaves. */
export function usePresence(open, ms = 200) {
    const [here, setHere] = useState(!!open);
    const ref = useRef(null);
    const first = useRef(true);
    if (open && !here) setHere(true);

    useLayoutEffect(() => {
        const el = ref.current;
        const fromStart = first.current;
        first.current = false;
        if (!el) return undefined;
        if (open) {
            if (fromStart) el.style.transition = 'none';
            else el.getBoundingClientRect(); // draws its closed look first, to move from
            el.setAttribute('data-open', '');
            if (fromStart) {
                el.getBoundingClientRect();
                el.style.transition = '';
            }
            return undefined;
        }
        el.removeAttribute('data-open');
        const t = setTimeout(() => setHere(false), lessMotion() ? 0 : ms);
        return () => clearTimeout(t);
    }, [open, here, ms]);

    return { here, ref };
}

/** For what a tab, a filter or a step changes: when `id` is another one, the new
 * content comes up softly. Gives the ref for its box. `wait`: not here yet. */
export function useSoftChange(id, wait = false) {
    const ref = useRef(null);
    const shown = useRef(id);
    useLayoutEffect(() => {
        if (wait || shown.current === id) return;
        shown.current = id;
        ref.current?.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    }, [id, wait]);
    return ref;
}

/** A pop-up that gets taller or shorter while it is open (another step, rows that
 * arrive) glides to its new height instead of jumping. Gives the ref for it. */
export function useGlide() {
    const box = useRef({});
    useLayoutEffect(() => {
        const { el, height, moving } = box.current;
        if (!el) return;
        const from = moving?.playState === 'running' ? el.offsetHeight : height;
        moving?.cancel();
        const to = el.offsetHeight;
        box.current.height = to;
        if (Math.abs(to - from) < 4 || lessMotion()) return;
        const size = (h) => ({ height: `${h}px`, overflow: 'hidden' });
        box.current.moving = el.animate([size(from), size(to)], { duration: 220, easing: EASE });
    });
    return useCallback((el) => {
        box.current.watch?.disconnect();
        box.current = {};
        if (!el) return;
        // Other changes (the keyboard, a turned phone) are just taken over
        const watch = new ResizeObserver(() => {
            if (box.current.moving?.playState !== 'running') box.current.height = el.offsetHeight;
        });
        watch.observe(el);
        box.current = { el, watch, height: el.offsetHeight };
    }, []);
}

/** Rows (class "item-in") rise in one after another. A card was there already, as a
 * placeholder: it stays, and only what is in it fades in. */
function arrive(nodes) {
    const parts = nodes.flatMap((node) => {
        if (node.matches('.item-in')) return [node];
        const inside = [...node.querySelectorAll('.item-in')].filter((el) => !el.parentElement.closest('.item-in'));
        return inside.length ? inside : [node];
    });
    parts.slice(0, 12).forEach((el, i) => {
        const { backgroundColor, backgroundImage } = getComputedStyle(el);
        const card = backgroundColor !== 'rgba(0, 0, 0, 0)' || backgroundImage !== 'none';
        // A table row that moves looks odd, so it only fades
        const still = card || lessMotion() || el.tagName === 'TR';
        (card ? [...el.children] : [el]).forEach((part) => part.animate?.([{ opacity: 0, transform: still ? 'none' : 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
            { duration: 220, delay: still ? 0 : Math.min(i, 6) * 25, easing: EASE, fill: 'backwards' }));
    });
}

/** For a loading placeholder: what takes its place fades in. Everything that is
 * there from the start, or changes later (filters, search), just shows. */
export function useArrival(ref) {
    useLayoutEffect(() => {
        const parent = ref.current?.parentElement;
        if (!parent) return undefined;
        return () => {
            const before = new Set(parent.children);
            // The new content is put in right after this, still before it is drawn
            queueMicrotask(() => arrive([...parent.children].filter((el) => !before.has(el))));
        };
    }, [ref]);
}
