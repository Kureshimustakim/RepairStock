import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '@/features/auth/AuthLayout';
import { Fold } from '@/shared/components';
import { wakeServer } from '@/shared/api/client';
import { login } from '@/features/auth/api';
import { lastUsername, saveUsername } from '@/shared/lib/brand';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { sanitizeInput, setSecureToken } from '@/shared/api/session';
import { getErrorMessage } from '@/shared/lib/errors';
import { APP_VERSION } from '@/shared/config';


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
    waking: ['bg-warning animate-pulse', 'Waking server... this can take up to a minute'],
    ready: ['bg-success', 'Server ready'],
    offline: ['bg-destructive', 'Cannot reach the server'],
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
            const res = await login({ username: sanitizeInput(username), password, rememberMe });
            saveUsername(sanitizeInput(username));
            setSecureToken(res.access_token, rememberMe);
            setUser(res.user);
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
        <AuthLayout footer={`RepairStock v${APP_VERSION}`}>
            <h2 className="text-xl font-semibold tracking-[-0.015em]">Welcome back</h2>
            <p className="text-sm text-muted-foreground mt-0.5 mb-5">Sign in to your shop</p>
            <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="username" className="block text-[13px] font-medium text-ink-2">Username</label>
                    <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required
                        autoCapitalize="none" autoComplete="username" placeholder="Enter your username" className="h-11 text-[15px]" />
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="password" className="block text-[13px] font-medium text-ink-2">Password</label>
                    <div className="relative">
                        <Input id="password" type={showPassword ? 'text' : 'password'} value={password} required autoComplete="current-password"
                            autoFocus={!!username} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-11 text-[15px] pr-11" />
                        <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground active:bg-muted">
                            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                        </button>
                    </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox checked={rememberMe} onCheckedChange={(c) => setRememberMe(c === true)} />
                    <span className="text-sm text-muted-foreground">Keep me signed in on this device</span>
                </label>
                {error && (
                    <p role="alert" className="fade-in flex items-start gap-2 text-sm text-destructive bg-destructive-soft border border-destructive/25 rounded-xl p-3">
                        <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" /> {error}
                    </p>
                )}
                <Button type="submit" loading={loading} loadingText="Signing in…" className="w-full h-11 text-[15px]">
                    Sign in <ArrowRight aria-hidden="true" />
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
                <Fold open={forgot} className="pt-2">
                    <p className="text-sm text-muted-foreground bg-muted rounded-xl p-3">
                        Ask the person who set up RepairStock for you. They can reset your password.
                    </p>
                </Fold>
            </div>
        </AuthLayout>
    );
}
