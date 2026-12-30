import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '@/features/auth/AuthLayout';
import { Fold, UpdateLine } from '@/shared/components';
import { wakeServer } from '@/shared/api/client';
import { login } from '@/features/auth/api';
import { lastUsername, saveUsername } from '@/shared/lib/brand';
import { lessMotion } from '@/shared/lib/motion';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { sanitizeInput, setSecureToken } from '@/shared/api/session';
import { getErrorMessage } from '@/shared/lib/errors';
import { APP_VERSION } from '@/shared/config';

/** Green "Server ready", amber "Waking the server" or red with Try again. */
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
    checking: ['bg-muted-foreground/40', 'Connecting to the server'],
    waking: ['bg-warning animate-pulse', 'Waking the server, up to a minute'],
    ready: ['bg-success', 'Server ready'],
    offline: ['bg-destructive', 'Cannot reach the server'],
};

const WRONG = 'Wrong username or password.';

/** A mouse, so most likely real keys too: a computer. */
const atComputer = () => window.matchMedia('(pointer: fine)').matches;

const shake = (el) => !lessMotion() && el.animate([0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'ease-out' });

/** The login lies over the app (App.jsx). After signing in it stays for one more second:
 * the app is already loading under it while the phone closes up. */
export default function Login({ user, onSignedIn }) {
    const [here, setHere] = useState(!user);
    if (!user && !here) setHere(true);
    return here ? <SignIn signedIn={!!user} onSignedIn={onSignedIn} onGone={() => setHere(false)} /> : null;
}

/** One line of the box: the name on the left, the field beside it. */
function Row({ id, label, children, ...field }) {
    return (
        <div className="grid grid-cols-[84px_minmax(0,1fr)_auto] h-[46px] pl-[15px]">
            <label htmlFor={id} className="flex items-center text-[13.5px] text-muted-foreground">{label}</label>
            <input id={id} required {...field} className="min-w-0 pr-2 bg-transparent text-[15px] text-foreground outline-none placeholder-shown:text-ellipsis" />
            {children}
        </div>
    );
}

function SignIn({ signedIn, onSignedIn, onGone }) {
    const [username, setUsername] = useState(lastUsername);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [forgot, setForgot] = useState(false);
    const [loading, setLoading] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState('');
    const [server, recheck] = useServerStatus();
    const box = useRef(null);

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!atComputer()) document.activeElement?.blur(); // the phone's keyboard goes down: the answer is seen
        setLoading(true);
        setError('');
        try {
            const res = await login({ username: sanitizeInput(username), password, rememberMe });
            saveUsername(sanitizeInput(username));
            setSecureToken(res.access_token, rememberMe);
            setLeaving(true);
            // The phone starts to close first. Building the app takes a moment, and then it happens behind it.
            setTimeout(() => onSignedIn(res.user), 50);
        } catch (err) {
            const status = err.response?.status;
            let message;
            if (status === 429) message = getErrorMessage(err, 'Too many attempts. Try again later.');
            else if (status === 401) message = WRONG;
            else if (!err.response) message = 'Cannot reach the server. It may be starting up, please try again in a moment.';
            else message = getErrorMessage(err, 'Login failed');
            setError(message);
            setLoading(false);
            if (message === WRONG) shake(box.current);
            if (!err.response) recheck();
        }
    };

    const gone = () => {
        setLeaving(false);
        setLoading(false);
        onGone();
    };

    const wrong = error === WRONG;
    const [dot, label] = STATUS[server];
    return (
        <AuthLayout leaving={leaving || signedIn} onGone={gone} foot={(
            <>
                <div className="flex items-center gap-2 min-w-0" role="status" aria-live="polite">
                    <span className={cn('w-2 h-2 rounded-full flex-shrink-0', dot)} aria-hidden="true" />
                    <span>
                        {label}
                        {server === 'offline' && <button type="button" onClick={recheck} className="ml-2 min-h-8 font-medium text-foreground underline underline-offset-2">Try again</button>}
                    </span>
                </div>
                <span className="whitespace-nowrap">RepairStock {APP_VERSION}</span>
            </>
        )}>
            <UpdateLine />
            <form onSubmit={handleLogin} aria-label="Sign in" className="space-y-[11px]">
                <div ref={box} className={cn('rounded-[14px] border bg-card transition-[border-color,box-shadow] duration-150 focus-within:ring-[3px]',
                    wrong ? 'border-destructive focus-within:ring-destructive/20' : 'border-login-line focus-within:border-primary focus-within:ring-brand/35')}>
                    <Row id="username" label="Username" value={username} onChange={(e) => setUsername(e.target.value)}
                        autoCapitalize="none" autoComplete="username" placeholder="Enter your username" aria-invalid={wrong || undefined} />
                    <div className={cn('border-t transition-colors duration-150', wrong ? 'border-destructive' : 'border-login-line')} />
                    <Row id="password" label="Password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                        autoFocus={!!username && atComputer()} autoComplete="current-password" placeholder="Enter your password" aria-invalid={wrong || undefined}>
                        {/* Pressing it leaves the field open, and so the phone's keyboard */}
                        <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onMouseDown={(e) => e.preventDefault()} onClick={() => setShowPassword(!showPassword)}
                            className="w-[42px] flex items-center justify-center rounded-xl text-muted-foreground transition-colors hover:text-foreground active:text-foreground">
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </Row>
                </div>
                <Fold open={!!error}>
                    <p role="alert" className="flex items-start gap-2 text-[13px] leading-[18px] text-destructive">
                        <AlertCircle size={16} className="mt-px flex-shrink-0" aria-hidden="true" /> {error}
                    </p>
                </Fold>
                <Fold open={forgot}>
                    <p className="text-[13px] leading-[18px] text-muted-foreground">Ask the person who set up RepairStock for you. They can reset your password.</p>
                </Fold>
                <div className="flex items-center justify-between gap-3 text-[13.5px]">
                    <label className="flex items-center gap-2 min-h-8 cursor-pointer select-none">
                        <Checkbox checked={rememberMe} onCheckedChange={(c) => setRememberMe(c === true)} /> Keep me signed in
                    </label>
                    <button type="button" onClick={() => setForgot((f) => !f)} aria-expanded={forgot}
                        className="min-h-8 text-muted-foreground transition-colors hover:text-foreground">Forgot password?</button>
                </div>
                <Button type="submit" loading={loading} loadingText="Signing in…" className="w-full h-11 rounded-full text-[15px] font-semibold gap-2 [&_svg]:size-[18px]">
                    Sign in <ArrowRight aria-hidden="true" />
                </Button>
            </form>
        </AuthLayout>
    );
}
