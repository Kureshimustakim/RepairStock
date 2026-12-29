import { useCallback, useRef } from 'react';

/** Phone: a sheet follows the finger the way it came in, and closes when it is
 * dragged far enough or flicked. The dark layer behind it gets lighter with it.
 * way 'down': a bottom sheet, from anywhere while it is at its top. With a field in
 * it only from its handle and title, so a slip never throws away what was typed.
 * way 'right': from anywhere on a side panel (up and down still scrolls it).
 * Gives [ref for the sheet, ref for its close button]. */
export function useSwipeToClose(forwardedRef, way) {
    const closeRef = useRef(null);
    const cleanup = useRef(null);
    const setRef = useCallback((el) => {
        if (typeof forwardedRef === 'function') forwardedRef(el);
        else if (forwardedRef) forwardedRef.current = el;
        cleanup.current?.();
        cleanup.current = null;
        if (!el) return;

        const down = way === 'down';
        const at = (e) => (down ? e.touches[0].clientY : e.touches[0].clientX);
        const across = (e) => (down ? e.touches[0].clientX : e.touches[0].clientY);
        const shade = () => (el.previousElementSibling?.classList.contains('bg-overlay') ? el.previousElementSibling : null);
        let from = null; // where the finger came down; null = not dragging
        let side = 0;
        let moved = 0;
        let began = 0;
        let sure = false; // it is a swipe, not a scroll

        const start = (e) => {
            from = null;
            if (e.touches.length !== 1 || (down && window.innerWidth >= 640)) return;
            const title = down && at(e) - el.getBoundingClientRect().top <= 64;
            if (down && !title && el.querySelector('input, textarea')) return;
            for (let box = down ? e.target : null; box; box = box === el ? null : box.parentElement) if (box.scrollTop > 0) return;
            from = at(e);
            side = across(e);
            moved = 0;
            sure = title;
            began = Date.now();
        };
        const move = (e) => {
            if (from === null) return;
            const d = at(e) - from;
            if (!sure) {
                const other = Math.abs(across(e) - side);
                if (Math.max(Math.abs(d), other) < 8) return;
                if (other > Math.abs(d) || (down && d < 0)) { from = null; return; } // scrolling the list
                sure = true;
                from = at(e); // from here on it follows, without a jump
            }
            moved = Math.max(0, at(e) - from);
            el.style.transition = 'none';
            el.style.transform = `translate${down ? 'Y' : 'X'}(${moved}px)`;
            if (shade()) shade().style.opacity = String(1 - moved / (down ? el.offsetHeight : el.offsetWidth));
        };
        const end = (e) => {
            if (from === null) return;
            from = null;
            const fast = moved / Math.max(1, Date.now() - began) > 0.5;
            el.style.transition = 'transform 220ms var(--ease-out-soft)';
            if (e.type === 'touchend' && (moved > 110 || (fast && moved > 30))) {
                el.style.transform = `translate${down ? 'Y' : 'X'}(100%)`;
                setTimeout(() => { el.style.animation = 'none'; closeRef.current?.click(); }, 180);
            } else {
                el.style.transform = '';
                if (shade()) shade().style.opacity = '';
            }
        };
        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', move, { passive: true });
        el.addEventListener('touchend', end);
        el.addEventListener('touchcancel', end);
        cleanup.current = () => {
            el.removeEventListener('touchstart', start);
            el.removeEventListener('touchmove', move);
            el.removeEventListener('touchend', end);
            el.removeEventListener('touchcancel', end);
        };
    }, [forwardedRef, way]);
    return [setRef, closeRef];
}
