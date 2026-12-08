import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Checkbox } from '../../components/ui/checkbox';
import { sanitizeInput, setSecureToken } from '../../utils/security';
import { getErrorMessage } from '../../utils/errors';

export default function Login({ setUser }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [forgot, setForgot] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append('username', sanitizeInput(username));
            params.append('password', password);
            params.append('remember_me', rememberMe);
            const res = await axiosInstance.post('/auth/login', params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            setSecureToken(res.data.access_token, rememberMe);
            setUser(res.data.user);
        } catch (error) {
            const status = error.response?.status;
            if (status === 429) toast.error(getErrorMessage(error, 'Too many attempts. Try again later.'));
            else if (status === 401) toast.error('Wrong username or password.');
            else if (!error.response) toast.error('Cannot reach the server. It may be starting up, please try again in a moment.');
            else toast.error(getErrorMessage(error, 'Login failed'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout>
            <div className="mb-8">
                <h2 className="text-4xl font-bold text-foreground tracking-tight">Sign in</h2>
                <p className="text-muted-foreground mt-2 text-lg">Owner login</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-1.5">
                    <label htmlFor="username" className="text-sm font-semibold text-foreground">Username</label>
                    <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required
                        autoCapitalize="none" autoComplete="username" placeholder="Enter your username" className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label htmlFor="password" className="text-sm font-semibold text-foreground">Password</label>
                        <button type="button" onClick={() => setForgot((f) => !f)} aria-expanded={forgot}
                            className="text-sm text-muted-foreground hover:text-foreground">Forgot password?</button>
                    </div>
                    <div className="relative">
                        <Input id="password" type={showPassword ? 'text' : 'password'} value={password} required autoComplete="current-password"
                            onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-12 text-base pr-11" />
                        <button type="button" aria-label="Show password" onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                    {forgot && (
                        <p className="text-sm text-muted-foreground bg-muted rounded-lg p-3">
                            Ask the person who set up RepairStock for you. They can reset your password.
                        </p>
                    )}
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox checked={rememberMe} onCheckedChange={(c) => setRememberMe(c === true)} />
                    <span className="text-sm text-muted-foreground">Keep me signed in on this device</span>
                </label>
                <Button type="submit" disabled={loading} className="w-full h-12 text-base font-semibold rounded-lg bg-foreground text-background hover:opacity-90">
                    {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in...</> : <>Sign in <ArrowRight className="w-4 h-4 ml-2" /></>}
                </Button>
            </form>
        </AuthLayout>
    );
}
