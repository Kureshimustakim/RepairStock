import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';

/** Keeps pop-ups and the field being typed in above the phone keyboard.
 *
 * In the app (Android): the keyboard plugin shrinks the screen in one step
 * when the keyboard starts to open, so bottom sheets and the Save bar would
 * jump. Elements with the class "kb-follow" are pushed back to where they
 * were (--kb-shift) and then slide to their new place together with the
 * keyboard. While the keyboard is open the root has the class "kb-open".
 *
 * In a phone browser the keyboard may cover the page instead: --kb is the
 * part it covers, and bottom sheets sit above it. */
export function setupKeyboard() {
    const root = document.documentElement;
    root.style.setProperty('--kb', '0px');
    root.style.setProperty('--kb-shift', '0px');

    if (Capacitor.isNativePlatform()) {
        let height = window.innerHeight;
        let width = window.innerWidth;
        let frame = 0;
        window.addEventListener('resize', () => {
            const moved = height - window.innerHeight; // > 0: screen got shorter
            const sameWidth = window.innerWidth === width;
            height = window.innerHeight;
            width = window.innerWidth;
            if (!sameWidth || Math.abs(moved) < 80) return; // turned the phone, or not the keyboard
            // Put things back where they were, without animation...
            cancelAnimationFrame(frame);
            root.classList.add('kb-snap');
            root.style.setProperty('--kb-shift', `${moved}px`);
            // ...then, after that frame is drawn, let them slide to the new place.
            frame = requestAnimationFrame(() => {
                frame = requestAnimationFrame(() => {
                    root.classList.remove('kb-snap');
                    root.style.setProperty('--kb-shift', '0px');
                });
            });
        });
        Keyboard.addListener('keyboardWillShow', () => root.classList.add('kb-open'));
        Keyboard.addListener('keyboardDidShow', () => scrollFocused());
        Keyboard.addListener('keyboardWillHide', () => root.classList.remove('kb-open'));
        return;
    }

    if (window.visualViewport) {
        const vv = window.visualViewport;
        const update = () => root.style.setProperty('--kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
    }
    document.addEventListener('focusin', (e) => {
        if (e.target.matches?.('input, textarea')) setTimeout(scrollFocused, 300);
    });
}

/** Scroll the field being typed in into view, only as far as needed. */
function scrollFocused() {
    const el = document.activeElement;
    if (el?.matches?.('input, textarea')) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
