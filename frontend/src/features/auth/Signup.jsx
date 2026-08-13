import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';
import { User, Mail, Lock } from 'lucide-react';
import { setSecureToken, sanitizeInput, logSecurityEvent, validatePasswordStrength } from '../../utils/security';
import { getErrorMessage } from '../../utils/errors';

export default function Signup({ setUser }) {
    const [username, setUsername] = useState('');
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [passwordErrors, setPasswordErrors] = useState([]);

    const handlePasswordChange = (value) => {
        setPassword(value);
        if (value) {
            const { errors } = validatePasswordStrength(value);
            setPasswordErrors(errors);
        } else {
            setPasswordErrors([]);
        }
    };

    const handleSignup = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }
        const { isValid } = validatePasswordStrength(password);
        if (!isValid) {
            toast.error('Please fix password requirements');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                username: sanitizeInput(username),
                email: sanitizeInput(email),
                full_name: sanitizeInput(fullName),
                password,
            };
            logSecurityEvent('signup_attempt', { username: payload.username, email: payload.email });
            const res = await axiosInstance.post('/auth/register', payload);
            if (res.data && res.data.id) {
                // /auth/register returns the created user, not a token, so signup
                // does not auto-login by design — the user logs in separately below.
                logSecurityEvent('signup_success', { username: payload.username });
                toast.success('Account created successfully! Please log in.');
                // Redirect to login
                setTimeout(() => window.location.href = '/login', 1000);
            } else {
                throw new Error('Unexpected server response');
            }
        } catch (err) {
            logSecurityEvent('signup_failed', { username: sanitizeInput(username), error: err.response?.status });
            const msg = getErrorMessage(err, err.message || 'Signup failed');
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout>
            <div className="lg:hidden flex justify-center mb-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 shadow-xl flex items-center justify-center">
                    <User className="w-10 h-10 text-white" />
                </div>
            </div>

            <div className="text-center mb-10">
                <h2 className="text-4xl font-bold text-neutral-900 mb-3">
                    Create an Account
                </h2>
                <p className="text-neutral-500 text-lg font-medium">Join Real Mobile Care today</p>
            </div>

            <form onSubmit={handleSignup} className="space-y-6">
                <div>
                    <Label htmlFor="username" className="text-neutral-700 font-semibold text-sm flex items-center gap-2">
                        <User className="w-4 h-4 text-indigo-400" />
                        Username
                    </Label>
                    <Input
                        id="username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="Pick a username"
                    />
                </div>
                <div>
                    <Label htmlFor="fullName" className="text-neutral-700 font-semibold text-sm flex items-center gap-2">
                        <User className="w-4 h-4 text-indigo-400" />
                        Full Name
                    </Label>
                    <Input
                        id="fullName"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="Your full name"
                    />
                </div>
                <div>
                    <Label htmlFor="email" className="text-neutral-700 font-semibold text-sm flex items-center gap-2">
                        <Mail className="w-4 h-4 text-indigo-400" />
                        Email
                    </Label>
                    <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="you@example.com"
                    />
                </div>
                <div>
                    <Label htmlFor="password" className="text-neutral-700 font-semibold text-sm flex items-center gap-2">
                        <Lock className="w-4 h-4 text-indigo-400" />
                        Password
                    </Label>
                    <Input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => handlePasswordChange(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="Create a strong password"
                    />
                    {password && passwordErrors.length > 0 && (
                        <ul className="mt-2 text-xs text-red-500 space-y-1">
                            {passwordErrors.map((err, i) => (
                                <li key={i}>• {err}</li>
                            ))}
                        </ul>
                    )}
                    {password && passwordErrors.length === 0 && (
                        <p className="mt-2 text-xs text-green-600">✓ Password meets all requirements</p>
                    )}
                </div>
                <div>
                    <Label htmlFor="confirmPassword" className="text-neutral-700 font-semibold text-sm flex items-center gap-2">
                        <Lock className="w-4 h-4 text-indigo-400" />
                        Confirm Password
                    </Label>
                    <Input
                        id="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="Re-enter your password"
                    />
                    {confirmPassword && password !== confirmPassword && (
                        <p className="mt-2 text-xs text-red-500">• Passwords do not match</p>
                    )}
                    {confirmPassword && password === confirmPassword && (
                        <p className="mt-2 text-xs text-green-600">✓ Passwords match</p>
                    )}
                </div>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-14 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-bold rounded-xl text-lg shadow-lg hover:shadow-xl transition-all duration-300"
                >
                    {loading ? 'Creating account...' : 'Sign Up'}
                </Button>
            </form>

            <div className="mt-6 text-center text-sm text-neutral-500">
                Already have an account?{' '}
                <Link to="/login" className="text-indigo-600 font-medium hover:underline">
                    Sign in
                </Link>
            </div>
        </AuthLayout>
    );
}