import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Checkbox } from '../../components/ui/checkbox';
import { toast } from 'sonner';
import { Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';
import { setSecureToken, removeToken, sanitizeInput, logSecurityEvent } from '../../utils/security';
import { isBiometricAvailable, isBiometricEnabled, setBiometricEnabled, verifyBiometric } from '../../utils/biometric';
import { getErrorMessage } from '../../utils/errors';

export default function Login({ setUser, portalType = 'staff' }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loginAttempts, setLoginAttempts] = useState(0);

    const isRetailer = portalType === 'retailer';

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setLoginAttempts(prev => prev + 1);

        try {
            const sanitizedUsername = sanitizeInput(username);
            logSecurityEvent('login_attempt', { username: sanitizedUsername, attempt: loginAttempts + 1 });

            const params = new URLSearchParams();
            params.append('username', sanitizedUsername);
            params.append('password', password);
            params.append('remember_me', rememberMe);

            const res = await axiosInstance.post('/auth/login', params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });

            if (res.data && res.data.access_token) {
                const loggedInUser = res.data.user;
                const loggedInAsRetailer = loggedInUser?.role === 'retailer';
                const loggedInAsStaff = loggedInUser?.role === 'admin' || loggedInUser?.role === 'staff';

                if (portalType === 'staff' && loggedInAsRetailer) {
                    removeToken();
                    toast.error('Retailer accounts must log in via the Retailer Portal.');
                    setLoading(false);
                    return;
                }
                if (portalType === 'retailer' && loggedInAsStaff) {
                    removeToken();
                    toast.error('Staff accounts must log in via the Staff Login.');
                    setLoading(false);
                    return;
                }

                setSecureToken(res.data.access_token, rememberMe);
                logSecurityEvent('login_success', { username: sanitizedUsername });

                if (rememberMe && !isBiometricEnabled() && await isBiometricAvailable()) {
                    const wantsBiometric = window.confirm(
                        'Enable fingerprint login on this device? You can turn this off later from your profile menu.'
                    );
                    if (wantsBiometric) {
                        if (await verifyBiometric('Enable fingerprint login')) {
                            setBiometricEnabled(true);
                            toast.success('Fingerprint login enabled');
                        } else {
                            toast.error('Fingerprint verification failed. You can try again later from your profile menu.');
                        }
                    }
                }

                setUser(loggedInUser);
                toast.success(`Welcome back, ${loggedInUser?.full_name || sanitizedUsername}`);
                setLoginAttempts(0);
            } else {
                throw new Error('Invalid response from server');
            }
        } catch (error) {
            logSecurityEvent('login_failed', {
                username: sanitizeInput(username),
                error: error.response?.status || 'unknown',
                attempt: loginAttempts + 1,
            });

            let errorMessage = 'Login failed';
            if (error.response) {
                if (error.response.status === 429) errorMessage = 'Too many attempts. Try again later.';
                else if (error.response.status === 401) errorMessage = 'Invalid username or password.';
                else if (error.response.status === 423) errorMessage = 'Account temporarily locked.';
                else errorMessage = getErrorMessage(error, 'Server error');
            } else if (error.request) {
                errorMessage = 'Cannot reach server. It may be waking up from sleep — please try again in a moment.';
            }
            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout portalType={portalType}>
            {/* Header */}
            <div className="mb-8">
                <h2 className="text-4xl font-bold text-foreground tracking-tight">
                    {isRetailer ? 'Retailer Sign In' : 'Sign in'}
                </h2>
                <p className="text-muted-foreground mt-2 text-lg">
                    {isRetailer
                        ? 'Access your wholesale portal'
                        : 'Enter your credentials to continue'}
                </p>
            </div>

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-1.5">
                    <label htmlFor="username" className="text-sm font-semibold text-foreground">Username</label>
                    <Input
                        id="username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        placeholder="Enter your username"
                        className="h-13 text-base"
                    />
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label htmlFor="password" className="text-sm font-semibold text-foreground">Password</label>
                        <Link to="/forgot-password" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="Enter your password"
                            className="h-13 text-base pr-11"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                        checked={rememberMe}
                        onCheckedChange={(checked) => setRememberMe(checked === true)}
                    />
                    <span className="text-sm text-muted-foreground">Remember me on this device</span>
                </label>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-13 text-base font-semibold rounded-lg bg-foreground text-background hover:opacity-90"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Signing in...
                        </>
                    ) : (
                        <>
                            Sign In
                            <ArrowRight className="w-4 h-4 ml-2" />
                        </>
                    )}
                </Button>
            </form>

            {/* Divider */}
            <div className="my-6 flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-sm text-muted-foreground">{isRetailer ? 'Not a retailer?' : 'Not staff?'}</span>
                <div className="flex-1 h-px bg-border" />
            </div>

            {/* Switch portal */}
            <Link
                to={isRetailer ? '/login' : '/retailer/login'}
                className="flex items-center justify-center gap-2 w-full h-13 rounded-lg border border-border text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
                {isRetailer ? 'Go to Staff Login' : 'Go to Retailer Portal'}
                <ArrowRight size={18} />
            </Link>
        </AuthLayout>
    );
}
