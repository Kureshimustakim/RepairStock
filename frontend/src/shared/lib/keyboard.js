import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';

/** Keeps pop-ups and the field being typed in above the phone keyboard.
 * Sets the CSS variable --kb to the part of the screen the keyboard still
 * covers (0 when the app was resized to make room), and scrolls the focused
 * field into view. */
export function setupKeyboard() {
    const root = document.documentElement;
    const setCover = (px) => root.style.setProperty('--kb', `${Math.max(0, Math.round(px))}px`);
    setCover(0);

    if (Capacitor.isNativePlatform()) {
        let fullHeight = window.innerHeight;
        window.addEventListener('resize', () => { if (window.innerHeight > fullHeight) fullHeight = window.innerHeight; });
        Keyboard.addListener('keyboardWillShow', ({ keyboardHeight }) => {
            // keyboardHeight is in device pixels on some phones
            const height = keyboardHeight > fullHeight ? keyboardHeight / window.devicePixelRatio : keyboardHeight;
            setCover(height - (fullHeight - window.innerHeight));
        });
        Keyboard.addListener('keyboardDidShow', () => {
            // The app may have been resized after "will show": only cover what is still hidden
            const shrunk = fullHeight - window.innerHeight;
            if (shrunk > 100) setCover(0);
            scrollFocused();
        });
        Keyboard.addListener('keyboardWillHide', () => setCover(0));
    } else if (window.visualViewport) {
        const vv = window.visualViewport;
        const update = () => setCover(window.innerHeight - vv.height - vv.offsetTop);
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
    }

    document.addEventListener('focusin', (e) => {
        if (e.target.matches?.('input, textarea, select')) setTimeout(scrollFocused, 300);
    });
}

function scrollFocused() {
    const el = document.activeElement;
    if (el?.matches?.('input, textarea')) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
