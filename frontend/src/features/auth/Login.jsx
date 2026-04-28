import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';
import { User, Lock, Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import { setSecureToken, removeToken, sanitizeInput, logSecurityEvent } from '../../utils/security';

export default function Login({ setUser, portalType = 'staff' }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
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

            const res = await axiosInstance.post('/auth/login', params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });

            if (res.data && res.data.access_token) {
                const loggedInUser = res.data.user;
                const loggedInAsRetailer = loggedInUser?.role === 'retailer';
                const loggedInAsStaff = loggedInUser?.role === 'admin' || loggedInUser?.role === 'staff';

                if (portalType === 'staff' && loggedInAsRetailer) {
                    removeToken();
                    toast.error('Retailer accounts must log in via the Retailer Portal.', {
                        description: 'Use the Retailer Portal login instead.',
                    });
                    setLoading(false);
                    return;
                }
                if (portalType === 'retailer' && loggedInAsStaff) {
                    removeToken();
                    toast.error('Staff accounts must log in via the Staff Login.', {
                        description: 'Use the Staff Login instead.',
                    });
                    setLoading(false);
                    return;
                }

                setSecureToken(res.data.access_token);
                setUser(loggedInUser);
                logSecurityEvent('login_success', { username: sanitizedUsername });
                toast.success('Login successful!', {
                    description: `Welcome back, ${loggedInUser?.full_name || sanitizedUsername}`,
                    icon: <ShieldCheck className="w-5 h-5 text-green-500" />,
                });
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
                if (error.response.status === 429) {
                    errorMessage = 'Too many login attempts. Please try again later.';
                } else if (error.response.status === 401) {
                    errorMessage = 'Invalid username or password.';
                } else if (error.response.status === 423) {
                    errorMessage = 'Account temporarily locked. Try again later.';
                } else {
                    errorMessage = error.response.data?.detail || `Server error: ${error.response.status}`;
                }
            } else if (error.request) {
                errorMessage = 'Cannot reach server. Please check your connection.';
            } else {
                errorMessage = error.message || 'Login failed';
            }

            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const accentColor = isRetailer ? 'indigo' : 'slate';

    return (
        <AuthLayout portalType={portalType}>
            {/* Header */}
            <div className="mb-10">
                <h2 className="text-4xl font-bold text-neutral-900 mb-3">
                    {isRetailer ? 'Retailer Sign In' : 'Welcome back'}
                </h2>
                <p className="text-neutral-500 text-base">
                    {isRetailer
                        ? 'Sign in to access your wholesale portal'
                        : 'Sign in to your management dashboard'}
                </p>
            </div>

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-6">
                {/* Username */}
                <div className="space-y-2">
                    <Label htmlFor="username" className="text-base font-semibold text-neutral-700">
                        Username
                    </Label>
                    <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                        <Input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            placeholder="Enter your username"
                            className="pl-11 h-14 text-base bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20 rounded-xl"
                        />
                    </div>
                </div>

                {/* Password */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-base font-semibold text-neutral-700">
                            Password
                        </Label>
                        <Link
                            to="/forgot-password"
                            className="text-sm text-indigo-600 hover:text-indigo-700 hover:underline font-medium"
                        >
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="Enter your password"
                            className="pl-11 pr-12 h-14 text-base bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20 rounded-xl"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                        >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {/* Submit */}
                <Button
                    type="submit"
                    disabled={loading}
                    className={`w-full h-14 text-base font-semibold rounded-xl flex items-center justify-center gap-2 mt-2 ${
                        isRetailer
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                >
                    {loading ? (
                        <>
                            <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            Signing in...
                        </>
                    ) : (
                        <>
                            Sign In
                            <ArrowRight className="w-5 h-5" />
                        </>
                    )}
                </Button>
            </form>

            {/* Divider */}
            <div className="my-7 flex items-center gap-3">
                <div className="flex-1 h-px bg-neutral-200" />
                <span className="text-sm text-neutral-400 font-medium">
                    {isRetailer ? 'Not a retailer?' : 'Not staff?'}
                </span>
                <div className="flex-1 h-px bg-neutral-200" />
            </div>

            {/* Switch portal */}
            <Link
                to={isRetailer ? '/login' : '/retailer/login'}
                className="flex items-center justify-center gap-2 w-full h-14 rounded-xl border border-neutral-200 text-base font-medium text-neutral-600 hover:bg-neutral-50 hover:border-neutral-300 transition-colors"
            >
                {isRetailer ? 'Go to Staff Login' : 'Go to Retailer Portal'}
                <ArrowRight className="w-5 h-5" />
            </Link>

            {/* Back to website */}
            <p className="text-center text-xs text-neutral-400 mt-6">
                <Link to="/" className="hover:text-neutral-600 hover:underline transition-colors">
                    ← Back to website
                </Link>
            </p>
        </AuthLayout>
    );
}
