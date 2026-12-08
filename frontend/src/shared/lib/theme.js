/**
 * The app is light-mode only. This just guarantees the `dark` class isn't
 * left on <html> from a stale pre-this-change localStorage value.
 */
export function initTheme() {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('theme');
}
