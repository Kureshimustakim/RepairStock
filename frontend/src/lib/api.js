import axios from 'axios';
import { getSecureToken, removeToken } from '../utils/security';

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

axiosInstance.interceptors.request.use((config) => {
    const token = getSecureToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const url = error.config?.url || '';
        if ((status === 401 || status === 423) && !url.includes('/auth/')) {
            removeToken();
            if (window.location.pathname !== '/login') window.location.href = '/login';
        }
        return Promise.reject(error);
    },
);

export const get = async (url, params) => (await axiosInstance.get(url, { params })).data;
export const post = async (url, body) => (await axiosInstance.post(url, body)).data;
export const put = async (url, body) => (await axiosInstance.put(url, body)).data;
export const patch = async (url, body) => (await axiosInstance.patch(url, body)).data;
export const del = async (url) => (await axiosInstance.delete(url)).data;

/** Wakes the server; resolves true when it answers. */
export async function wakeServer() {
    try {
        await axios.get(`${BACKEND_URL}/health`, { timeout: 90000 });
        return true;
    } catch {
        return false;
    }
}
