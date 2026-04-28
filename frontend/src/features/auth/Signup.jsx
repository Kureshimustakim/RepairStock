import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';
import { User, Mail, Lock } from 'lucide-react';
import { setSecureToken, sanitizeInput, logSecurityEvent } from '../../utils/security';

export default function Signup({ setUser }) {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSignup = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                username: sanitizeInput(username),
                email: sanitizeInput(email),
                password,
            };
            logSecurityEvent('signup_attempt', { username: payload.username, email: payload.email });
            const res = await axiosInstance.post('/auth/register', payload);
            if (res.data && res.data.id) {
                // Backend returns user directly from register endpoint, not Token
                // For signup, we auto-login after registration
                // Make a separate login call or update backend to return token
                logSecurityEvent('signup_success', { username: payload.username });
                toast.success('Account created successfully! Please log in.');
                // Redirect to login
                setTimeout(() => window.location.href = '/login', 1000);
            } else {
                throw new Error('Unexpected server response');
            }
        } catch (err) {
            logSecurityEvent('signup_failed', { username: sanitizeInput(username), error: err.response?.status });
            const msg = err.response?.data?.detail || err.message || 'Signup failed';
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
                <p className="text-neutral-500 text-lg font-medium">Join RepairStock today</p>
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
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="h-14 rounded-xl bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20"
                        placeholder="Create a strong password"
                    />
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