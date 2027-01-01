/**
 * Every build-time setting in one place. Values come from REACT_APP_* in
 * frontend/.env (local) or the build command (GitHub Actions, Render);
 * no other file reads process.env.
 */

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** App version shown on the login page and used for update checks (1.0.<build>). */
export const APP_VERSION = process.env.REACT_APP_VERSION || 'dev';

/** Server address fixed at build time ('' = work it out, development only). */
export const BUILD_BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';

const SAVED_URL_KEY = 'dynamic_backend_url';

// Released builds (website and phone app) use only the address set at build
// time: a link like ?api=... must never be able to send the login to another
// server. Local development may still switch with ?api=... (saved), or use
// the same host on port 8000.
function resolveBackendUrl() {
    if (IS_PRODUCTION && BUILD_BACKEND_URL) {
        localStorage.removeItem(SAVED_URL_KEY); // left by an older build
        return BUILD_BACKEND_URL;
    }
    const fromQuery = new URLSearchParams(window.location.search).get('api');
    if (fromQuery) {
        localStorage.setItem(SAVED_URL_KEY, fromQuery);
        window.history.replaceState({}, document.title, window.location.pathname);
        return fromQuery;
    }
    return localStorage.getItem(SAVED_URL_KEY) || BUILD_BACKEND_URL || `${window.location.protocol}//${window.location.hostname}:8000`;
}

export const BACKEND_URL = resolveBackendUrl();
export const API_URL = `${BACKEND_URL}/api/v1`;

/** The free server sleeps after ~15 minutes; waking can take up to a minute. */
export const API_TIMEOUT_MS = 60000;
/** A file to import: waking, checking and saving thousands of rows on a slow connection. */
export const IMPORT_TIMEOUT_MS = 180000;
