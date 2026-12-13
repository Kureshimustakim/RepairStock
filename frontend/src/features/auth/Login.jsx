import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import AuthLayout from '@/features/auth/AuthLayout';
import { axiosInstance, wakeServer } from '@/shared/api/client';
import { lastUsername, saveUsername } from '@/shared/lib/brand';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { sanitizeInput, setSecureToken } from '@/shared/lib/security';
import { getErrorMessage } from '@/shared/lib/errors';

const VERSION = process.env.REACT_APP_VERSION || 'dev';

/** Green "Server ready", amber "Waking server..." or red with Try again. */
function useServerStatus() {
    const [state, setState] = useState('checking');
    const check = useCallback(async () => {
        setState('checking');
        const slow = setTimeout(() => setState((s) => (s === 'checking' ? 'waking' : s)), 2500);
        const ok = await wakeServer();
        clearTimeout(slow);
        setState(ok ? 'ready' : 'offline');
    }, []);
    useEffect(() => { check(); }, [check]);
    return [state, check];
}

const STATUS = {
    checking: ['bg-muted-foreground/40', 'Connecting to server...'],
    waking: ['bg-amber-500 animate-pulse', 'Waking server... this can take up to a minute'],
    ready: ['bg-green-600', 'Server ready'],
    offline: ['bg-red-600', 'Cannot reach the server'],
};

export default function Login({ setUser }) {
    const [username, setUsername] = useState(lastUsername);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [forgot, setForgot] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [server, recheck] = useServerStatus();

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            params.append('username', sanitizeInput(username));
            params.append('password', password);
            params.append('remember_me', rememberMe);
            const res = await axiosInstance.post('/auth/login', params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            saveUsername(sanitizeInput(username));
            setSecureToken(res.data.access_token, rememberMe);
            setUser(res.data.user);
        } catch (err) {
            const status = err.response?.status;
            let message;
            if (status === 429) message = getErrorMessage(err, 'Too many attempts. Try again later.');
            else if (status === 401) message = 'Wrong username or password.';
            else if (!err.response) message = 'Cannot reach the server. It may be starting up, please try again in a moment.';
            else message = getErrorMessage(err, 'Login failed');
            setError(message);
            toast.error(message);
            if (!err.response) recheck();
        } finally {
            setLoading(false);
        }
    };

    const [dot, label] = STATUS[server];
    return (
        <AuthLayout footer={`RepairStock v${VERSION}`}>
            <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-6">Sign in to your shop</p>
            <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="username" className="text-sm font-medium">Username</label>
                    <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required
                        autoCapitalize="none" autoComplete="username" placeholder="Enter your username" className="h-11 text-[15px]" />
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="password" className="text-sm font-medium">Password</label>
                    <div className="relative">
                        <Input id="password" type={showPassword ? 'text' : 'password'} value={password} required autoComplete="current-password"
                            autoFocus={!!username} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-11 text-[15px] pr-11" />
                        <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox checked={rememberMe} onCheckedChange={(c) => setRememberMe(c === true)} />
                    <span className="text-sm text-muted-foreground">Keep me signed in on this device</span>
                </label>
                {error && (
                    <p role="alert" className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                        <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" /> {error}
                    </p>
                )}
                <Button type="submit" disabled={loading} className="w-full h-11 text-[15px] font-medium rounded-xl">
                    {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in...</> : <>Sign in <ArrowRight className="w-4 h-4 ml-2" /></>}
                </Button>
            </form>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground" role="status" aria-live="polite">
                <span className={cn('w-2 h-2 rounded-full', dot)} aria-hidden="true" />
                {label}
                {server === 'offline' && <button type="button" onClick={recheck} className="font-medium text-foreground underline">Try again</button>}
            </div>

            <div className="mt-4 text-center">
                <button type="button" onClick={() => setForgot((f) => !f)} aria-expanded={forgot}
                    className="text-sm text-muted-foreground hover:text-foreground">Forgot password?</button>
                {forgot && (
                    <p className="mt-2 text-sm text-muted-foreground bg-muted rounded-xl p-3">
                        Ask the person who set up RepairStock for you. They can reset your password.
                    </p>
                )}
            </div>
        </AuthLayout>
    );
}
