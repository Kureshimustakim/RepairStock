import axios from 'axios';
import { getSecureToken, removeToken } from '@/shared/lib/security';

// Backend address: ?api=... (saved), REACT_APP_BACKEND_URL, or same host :8000.
function backendUrl() {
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

// Requests waiting more than 3 seconds: the "Server is waking up" banner.
const SLOW_MS = 3000;
let slowCount = 0;
const slowListeners = new Set();
const setSlow = (delta) => {
    slowCount = Math.max(0, slowCount + delta);
    slowListeners.forEach((fn) => fn(slowCount > 0));
};
/** Calls fn(true/false) when a slow request starts / all slow requests end. */
export function onSlowRequests(fn) {
    slowListeners.add(fn);
    return () => slowListeners.delete(fn);
}
function stopSlowTimer(config) {
    if (!config?._slow) return;
    clearTimeout(config._slow.timer);
    if (config._slow.fired) setSlow(-1);
    config._slow = null;
}

axiosInstance.interceptors.request.use((config) => {
    const token = getSecureToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    const slow = { fired: false };
    slow.timer = setTimeout(() => { slow.fired = true; setSlow(1); }, SLOW_MS);
    config._slow = slow;
    return config;
});

axiosInstance.interceptors.response.use(
    (response) => { stopSlowTimer(response.config); return response; },
    (error) => {
        stopSlowTimer(error.config);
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
        return true;
    } catch {
        return false;
    }
}
