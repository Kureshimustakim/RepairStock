const THEME_KEY = 'theme';

function systemPrefersDark() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyTheme(theme) {
    const isDark = theme === 'dark' || (theme === 'system' && systemPrefersDark());
    document.documentElement.classList.toggle('dark', isDark);
}

/**
 * Get the stored preference ('light' | 'dark' | 'system'), defaulting to 'system'.
 */
export function getThemePreference() {
    return localStorage.getItem(THEME_KEY) || 'system';
}

/**
 * Store and apply a theme preference.
 */
export function setThemePreference(theme) {
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
}

/**
 * Apply the current preference (call once at startup), and keep the app in
 * sync with OS-level theme changes while "system" is selected.
 */
export function initTheme() {
    applyTheme(getThemePreference());

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (getThemePreference() === 'system') {
            applyTheme('system');
        }
    });
}
