import axios from 'axios';
import { getSecureToken, removeToken } from '@/shared/lib/security';

// Backend address. Released builds (website and phone app) use only the
// address set at build time (REACT_APP_BACKEND_URL): a link like ?api=...
// must never be able to send the login to another server. Local development
// may still switch with ?api=... (saved), or use the same host :8000.
function backendUrl() {
    if (process.env.NODE_ENV === 'production' && process.env.REACT_APP_BACKEND_URL) {
        localStorage.removeItem('dynamic_backend_url'); // left by an older build
        return process.env.REACT_APP_BACKEND_URL;
    }
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('api');
    if (fromQuery) {
        localStorage.setItem('dynamic_backend_url', fromQuery);
        window.history.replaceState({}, document.title, window.location.pathname);
        return fromQuery;
    }
    const saved = localStorage.getItem('dynamic_backend_url');
    if (saved) return saved;
    if (process.env.REACT_APP_BACKEND_URL) return process.env.REACT_APP_BACKEND_URL;
    return `${window.location.protocol}//${window.location.hostname}:8000`;
}

export const BACKEND_URL = backendUrl();
export const API = `${BACKEND_URL}/api/v1`;

// The free server sleeps after ~15 minutes; waking can take up to a minute.
export const axiosInstance = axios.create({ baseURL: API, timeout: 60000 });

// While any request runs (after 300 ms): a thin loading line at the top.
// "Server is waking up" only when the server was most likely asleep: nothing
// answered for 14+ minutes and the request is still waiting after 8 seconds.
const BUSY_MS = 300;
const WAKING_MS = 8000;
const ASLEEP_AFTER_MS = 14 * 60 * 1000;
let lastAnswerAt = 0;
const markAnswered = () => { lastAnswerAt = Date.now(); };

function counter() {
    let n = 0;
    const listeners = new Set();
    return {
        add(delta) { n = Math.max(0, n + delta); listeners.forEach((fn) => fn(n > 0)); },
        on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    };
}
const busy = counter();
const waking = counter();
/** fn(true/false) when requests start running / all have finished. */
export const onBusy = (fn) => busy.on(fn);
/** fn(true/false) when the server seems to be waking up / is awake. */
export const onSlowRequests = (fn) => waking.on(fn);

function stopTimers(config) {
    const t = config?._timers;
    if (!t) return;
    clearTimeout(t.busy);
    clearTimeout(t.waking);
    if (t.busyOn) busy.add(-1);
    if (t.wakingOn) waking.add(-1);
    config._timers = null;
}

axiosInstance.interceptors.request.use((config) => {
    const token = getSecureToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    const t = { busyOn: false, wakingOn: false };
    t.busy = setTimeout(() => { t.busyOn = true; busy.add(1); }, BUSY_MS);
    if (Date.now() - lastAnswerAt > ASLEEP_AFTER_MS) {
        t.waking = setTimeout(() => { t.wakingOn = true; waking.add(1); }, WAKING_MS);
    }
    config._timers = t;
    return config;
});

axiosInstance.interceptors.response.use(
    (response) => { stopTimers(response.config); markAnswered(); return response; },
    (error) => {
        stopTimers(error.config);
        if (error.response) markAnswered();
        const status = error.response?.status;
        const url = error.config?.url || '';
        if (status === 401 && !url.includes('/auth/')) {
            removeToken();
            if (window.location.pathname !== '/login') window.location.href = '/login';
        }
        return Promise.reject(error);
    },
);

// Saves carry an X-Request-Id. The same save sent again (after a timeout)
// has the same id, and the server answers "already saved" instead of saving
// it twice. The id = the save button's scope + what is being sent.
let saveScope = null;

/** Run fn with a save scope; requests started right away get the id. */
export function withSaveScope(scope, fn) {
    saveScope = scope;
    try {
        return fn();
    } finally {
        saveScope = null;
    }
}

export const newSaveScope = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function hash(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return h.toString(36);
}

function saveConfig(method, url, body) {
    if (!saveScope) return {};
    return { headers: { 'X-Request-Id': `${saveScope}-${hash(`${method} ${url} ${JSON.stringify(body ?? null)}`)}` } };
}

/** True when the server says this save was already done. */
export const isAlreadySaved = (error) => error?.response?.data?.code === 'already_saved';

export const get = async (url, params) => (await axiosInstance.get(url, { params })).data;
export const post = async (url, body) => (await axiosInstance.post(url, body, saveConfig('post', url, body))).data;
export const put = async (url, body) => (await axiosInstance.put(url, body, saveConfig('put', url, body))).data;
export const patch = async (url, body) => (await axiosInstance.patch(url, body, saveConfig('patch', url, body))).data;
export const del = async (url) => (await axiosInstance.delete(url, saveConfig('delete', url))).data;

/** Wakes the server; resolves true when it answers. */
export async function wakeServer() {
    try {
        await axios.get(`${BACKEND_URL}/health`, { timeout: 90000 });
        markAnswered();
        return true;
    } catch {
        return false;
    }
}
