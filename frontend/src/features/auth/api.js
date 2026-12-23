import { axiosInstance } from '@/shared/api/client';

/** Log in. The server takes a form (OAuth2 style), not JSON. Gives { access_token, user }. */
export async function login({ username, password, rememberMe }) {
    const params = new URLSearchParams();
    params.append('username', username);
    params.append('password', password);
    params.append('remember_me', rememberMe);
    const res = await axiosInstance.post('/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    return res.data;
}
